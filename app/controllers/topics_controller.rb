# frozen_string_literal: true

class TopicsController < ApiController
  before_action :authenticate_topic_editor!,
                only: %i[create update destroy import_users import_articles
                         generate_timepoints incremental_topic_build
                         generate_article_analytics start_data_generation
                         remove_article add_article]

  def index
    if current_editor && params[:owned]
      @topics = current_editor.is_a?(AdminUser) ? Topic.all : current_editor.topics
      return
    end

    @topics = Topic.where(display: true)
  end

  def show
    @topic = Topic.find(params[:id])
    @enable_caching = !current_editor&.can_edit_topic?(@topic)
  end

  def create
    topic_service = TopicService.new(topic_editor: @topic_editor, auto_import: true)
    @topic = topic_service.create_topic(topic_params:)
    render :show
  end

  def update
    topic = find_editable_topic
    topic_service = TopicService.new(topic_editor: @topic_editor, topic:, auto_import: true)
    @topic = topic_service.update_topic(topic_params:)
    render :show
  end

  def destroy
    topic = find_editable_topic
    topic_service = TopicService.new(topic_editor: @topic_editor, topic:)
    topic_service.delete_topic
    head :no_content
  end

  def import_users
    topic = find_editable_topic
    topic_service = TopicService.new(topic_editor: @topic_editor, topic:)
    topic_service.import_users
    @topic = topic.reload
    render :show
  end

  def import_articles
    topic = find_editable_topic
    topic_service = TopicService.new(topic_editor: @topic_editor, topic:)
    topic_service.import_articles
    @topic = topic.reload
    render :show
  end

  def generate_timepoints
    topic = find_editable_topic
    topic_service = TopicService.new(topic_editor: @topic_editor, topic:)
    force_updates = ActiveModel::Type::Boolean.new.cast(params[:force_updates]) || false
    topic_service.generate_timepoints(force_updates:)
    @topic = topic.reload
    render :show
  end

  def generate_article_analytics
    topic = find_editable_topic
    topic_service = TopicService.new(topic_editor: @topic_editor, topic:)
    topic_service.generate_article_analytics
    @topic = topic.reload
    render :show
  end

  def topic_article_analytics
    topic = Topic.find(params[:id])
    wiki = topic.wiki
    return render json: { error: 'Wiki not found' }, status: :not_found unless wiki

    article_titles = topic.active_article_bag&.articles&.pluck(:title) || []
    return render json: { error: 'No articles found' }, status: :not_found if article_titles.empty?

    if topic.article_analytics_exist?
      render json: topic.article_analytics_data
    else
      render json: {
        status: topic.generate_article_analytics_status,
        percent_complete: topic.generate_article_analytics_percent_complete,
        message: 'Article analytics need to be generated. Please run generate_article_analytics first.'
      }
    end
  end

  def language_links
    topic = Topic.find(params[:id])
    return render json: { error: 'Wiki not found' }, status: :not_found unless topic.wiki

    service = ArticleStatsService.new(topic.wiki)

    result = if params[:articles].present?
               service.language_links_for_articles(Array(params[:articles]))
             else
               service.language_links_for_topic(topic)
             end

    Rails.logger.info("[language_links] Final result (#{result.size} articles): #{result.inspect}")
    render json: result
  rescue ArticleStatsService::RateLimitError
    render json: { error: 'Failed to fetch language links from Wikipedia. Please try again later.' },
           status: :too_many_requests
  rescue ArticleStatsService::FetchError => e
    render json: { error: e.message }, status: :bad_gateway
  end

  def article_language_comparison
    topic = Topic.find(params[:id])
    return render json: { error: 'Wiki not found' }, status: :not_found unless topic.wiki

    article_title = params[:article]
    unless article_title.present?
      return render json: { error: 'Article title is required' },
                    status: :bad_request
    end

    service = ArticleStatsService.new(topic.wiki)
    result = service.article_comparison(article_title)
    render json: result
  rescue ArticleStatsService::RateLimitError, ArticleStatsService::FetchError => e
    render json: { error: e.message }, status: :service_unavailable
  end

  def article_time_travel
    topic = Topic.find(params[:id])
    return render json: { error: 'Wiki not found' }, status: :not_found unless topic.wiki

    result = ArticleTimeTravelService.new(topic, metrics: params[:metrics]).call(
      article_titles: params[:articles],
      start_year: params[:start_year].to_s.to_i,
      end_year: params[:end_year].to_s.to_i
    )
    render json: result
  rescue ArticleTimeTravelService::InvalidRequest => e
    render json: { error: e.message }, status: :bad_request
  rescue ArticleStatsService::RateLimitError, ArticleStatsService::FetchError => e
    render json: { error: e.message }, status: :service_unavailable
  end

  def incremental_topic_build
    topic = find_editable_topic
    topic_service = TopicService.new(topic_editor: @topic_editor, topic:)
    force_updates = ActiveModel::Type::Boolean.new.cast(params[:force_updates]) || false
    topic_service.incremental_topic_build(force_updates:)
    @topic = topic.reload
    render :show
  end

  def start_data_generation
    topic = find_editable_topic
    topic_service = TopicService.new(topic_editor: @topic_editor, topic:)
    topic_service.start_data_generation
    @topic = topic.reload
    render :show
  rescue ImpactVisualizerErrors::TopicNotReadyForDataGeneration
    render json: { error: 'Topic has no articles to process. Add articles or attach a CSV first.' },
           status: :unprocessable_entity
  end

  def remove_article
    topic = find_editable_topic
    removed = topic.remove_article_from_active_bag!(title: params[:title].to_s)
    return render(json: { error: 'Article not found in topic' }, status: :not_found) unless removed

    @topic = topic.reload
    render :show
  end

  def add_article
    topic = find_editable_topic
    raw_title = params[:title].to_s.strip
    if raw_title.blank?
      return render(json: { error: 'Article title is required' }, status: :unprocessable_entity)
    end

    page_info = WikiActionApi.new(topic.wiki).get_page_info(title: raw_title)
    if page_info.nil? || page_info['pageid'].blank?
      return render(json: { error: "No article named \"#{raw_title}\" found on " \
                                   "#{topic.wiki.language}.#{topic.wiki.project}.org" },
                    status: :unprocessable_entity)
    end

    canonical_title = page_info['title']
    article = topic.add_article_to_active_bag!(title: canonical_title,
                                               pageid: page_info['pageid'])
    if article.nil?
      return render(json: { error: "\"#{canonical_title}\" is already in this topic" },
                    status: :unprocessable_entity)
    end

    begin
      ArticleAnalyticsService.new(topic).generate_for_article(article)
    rescue StandardError => e
      Rails.logger.error('[TopicsController#add_article] analytics failed for ' \
                         "#{canonical_title}: #{e.class}: #{e.message}")
      topic.remove_article_from_active_bag!(title: canonical_title)
      return render(json: { error: 'Failed to fetch article analytics from Wikipedia. Please try again.' },
                    status: :bad_gateway)
    end

    @topic = topic.reload
    render :show
  end

  protected

  def find_editable_topic
    if @topic_editor.is_a?(AdminUser)
      Topic.find(params[:id])
    else
      @topic_editor.topics.find(params[:id])
    end
  end

  def topic_params
    the_params = params.require(:topic).permit(:name, :description, :wiki_id, :chart_time_unit,
                                               :editor_label, :start_date, :end_date, :users_csv,
                                               :articles_csv, :slug, :timepoint_day_interval,
                                               :convert_tokens_to_words, :tokens_per_word)

    # Empty string from a blank "Tokens per Word" input means "use the
    # per-language default" — store as nil so Topic#tokens_per_word_effective
    # falls back to Wiki#tokens_per_word_default. Without this, PG rejects
    # the empty-string cast to float.
    the_params[:tokens_per_word] = nil if the_params[:tokens_per_word].blank?

    # Working around Axios bug on front-end that leads to a hash instead of array
    unsafe = params[:topic].to_unsafe_h
    if unsafe[:classification_ids].is_a?(Array)
      the_params[:classification_ids] = unsafe[:classification_ids]
    elsif unsafe[:classification_ids].is_a?(Hash)
      the_params[:classification_ids] = unsafe[:classification_ids].values
    end

    the_params
  end
end
