# frozen_string_literal: true

class ArticleTimeTravelService
  MIN_DATE = Date.new(2015, 8, 1)
  VIEWS_WINDOW_DAYS = 30
  THREADS_COUNT = 3
  METRICS = %i[lead_section_size talk_size average_daily_views edits_in_period].freeze

  class InvalidRequest < StandardError; end

  def initialize(topic, metrics: METRICS)
    @topic = topic
    @metrics = Array(metrics).map { |metric| metric.to_s.to_sym } & METRICS
    @article_stats_service = ArticleStatsService.new(topic.wiki)
  end

  def call(article_titles:, start_date:, end_date:)
    titles = validate_titles(article_titles)
    start_date, end_date = validate_dates(start_date, end_date)

    articles = @topic.active_article_bag.articles.where(title: titles).to_a
    result = {}
    semaphore = Mutex.new

    articles.each_slice(THREADS_COUNT) do |slice|
      threads = slice.map do |article|
        Thread.new(article) do |a|
          snapshots = snapshots_for(a, start_date, end_date)
          semaphore.synchronize { result[a.title] = snapshots }
        end
      end
      threads.each(&:join)
    end

    titles.index_with { |title| result[title] || empty_snapshots(start_date, end_date) }
  end

  private

  def validate_titles(article_titles)
    titles = Array(article_titles).map(&:to_s).uniq.reject(&:blank?)
    raise InvalidRequest, 'At least one article is required' if titles.empty?

    reject_unknown_titles(titles)
    titles
  end

  def reject_unknown_titles(titles)
    bag = @topic.active_article_bag
    known = bag ? bag.articles.pluck(:title) : []
    unknown = titles - known
    raise InvalidRequest, "Unknown articles: #{unknown.join(', ')}" if unknown.any?
  end

  # Allow one day past the server's today so a viewer ahead of UTC can pick
  # their own today; snapshot_date clamps it back.
  def validate_dates(*values)
    dates = values.map { |value| Date.iso8601(value.to_s) }
    unless dates.all? { |date| date.between?(MIN_DATE, Date.current + 1) }
      raise InvalidRequest, "Dates must be between #{MIN_DATE.iso8601} and today"
    end
    raise InvalidRequest, 'Start date must be before end date' unless dates.first < dates.last

    dates
  rescue Date::Error
    raise InvalidRequest, 'Dates must be in YYYY-MM-DD format'
  end

  def empty_snapshots(start_date, end_date)
    { start_date.iso8601 => nil, end_date.iso8601 => nil }
  end

  def snapshots_for(article, start_date, end_date)
    @article_stats_service.update_details_for_article(article:)
    article.reload

    if article.missing
      Rails.logger.info("[ArticleTimeTravelService] #{article.title} is missing, skipping")
      return empty_snapshots(start_date, end_date)
    end

    start_snapshot, end_snapshot = [start_date, end_date].map { |date| snapshot(article, date) }
    start_rev_id = start_snapshot&.delete(:revision_id)
    end_rev_id = end_snapshot&.delete(:revision_id)
    if @metrics.include?(:edits_in_period)
      end_snapshot&.merge!(edits_in_period(article, start_date, start_rev_id, end_rev_id))
    end

    { start_date.iso8601 => start_snapshot, end_date.iso8601 => end_snapshot }
  end

  def snapshot(article, requested_date)
    date = snapshot_date(requested_date)
    return nil unless existed_at?(article, date)

    revision = fetch(:revision, article) do
      @article_stats_service.get_revision_at_date(article:, date:)
    end
    return nil unless revision && revision['size']

    { revision_id: revision['revid'], article_size: revision['size'] }
      .merge(requested_metrics(article, date))
  end

  def requested_metrics(article, date)
    stats = @article_stats_service
    fetchers = {
      lead_section_size: -> { stats.get_lead_section_size_at_date(article:, date:) },
      talk_size: -> { stats.get_talk_page_size_at_date(article:, date:) },
      average_daily_views: -> { average_daily_views(article, date) }
    }
    fetchers.slice(*@metrics).to_h { |key, fetcher| [key, fetch(key, article, &fetcher)] }
  end

  # The 30 days before the date, ending the day before: pageview data lags
  # about a day, so a window ending today would miss its last day.
  def average_daily_views(article, date)
    from = date - VIEWS_WINDOW_DAYS
    to = date - 1
    @article_stats_service.get_average_daily_views(
      article: article.title,
      start_year: from.year, start_month: from.month, start_day: from.day,
      end_year: to.year, end_month: to.month, end_day: to.day
    )&.round
  end

  def edits_in_period(article, start_date, start_rev_id, end_rev_id)
    return edits_result(0) if start_rev_id == end_rev_id

    created_in_period = !existed_at?(article, snapshot_date(start_date))
    from_rev_id = created_in_period ? article.first_revision_id : start_rev_id
    return edits_result(nil) unless from_rev_id
    return edits_result(1) if from_rev_id == end_rev_id

    count_edits(article, from_rev_id, end_rev_id, created_in_period ? 2 : 1)
  end

  def count_edits(article, from_rev_id, to_rev_id, excluded_in_period)
    result = fetch(:edits_in_period, article) do
      @article_stats_service.get_edits_count_between(article:, from_rev_id:, to_rev_id:)
    end
    return edits_result(nil) unless result

    edits_result(result[:count] + excluded_in_period, capped: result[:capped])
  end

  def edits_result(count, capped: false)
    { edits_in_period: count, edits_in_period_capped: capped }
  end

  def existed_at?(article, date)
    first_revision_at = article.first_revision_at
    first_revision_at.present? && first_revision_at.to_date <= date
  end

  def snapshot_date(date)
    [date, Date.current].min
  end

  def fetch(what, article)
    yield
  rescue StandardError => e
    Rails.logger.error(
      "[ArticleTimeTravelService] Error fetching #{what} for #{article.title}: #{e.message}"
    )
    nil
  end
end
