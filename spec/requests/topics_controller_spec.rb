# frozen_string_literal: true

require 'rails_helper'

describe TopicsController do
  let!(:topic_editor) do
    topic_editor = create(:topic_editor)
    create_list(:topic, 8, display: false) do |topic|
      topic_editor.topics << topic
    end
    topic_editor
  end
  let!(:wiki) { Wiki.default_wiki }
  let!(:classifications) { create_list(:biography, 2) }

  describe '#index' do
    let!(:topics) { create_list(:topic, 10, display: true) }
    let!(:topic) { topics.first }
    let!(:topic_summary) do
      TopicSummary.create!(
        topic:,
        articles_count: 30,
        articles_count_delta: 20,
        attributed_articles_created_delta: 10,
        attributed_length_delta: 200,
        attributed_revisions_count_delta: 10,
        attributed_token_count: 6,
        average_wp10_prediction: 20.0,
        length: 900,
        length_delta: 600,
        revisions_count: 220,
        revisions_count_delta: 20,
        token_count: 300,
        token_count_delta: 200,
        classifications: []
      )
    end

    context 'with no topic_editor' do
      it 'returns only public "displayed" Topics and has the expected fields' do
        get '/api/topics'
        body = response.parsed_body
        expect(response.status).to eq(200)
        expect(body['topics'].count).to eq(10)
        response_topic = body['topics'].find { |t| t['id'] == topic.id }.with_indifferent_access
        expect(response_topic).to include(
          id: topic.id,
          name: topic.name,
          description: topic.description,
          editor_label: topic.editor_label,
          start_date: topic.start_date,
          end_date: topic.end_date,
          slug: topic.slug,
          timepoint_day_interval: topic.timepoint_day_interval,
          articles_count: topic.articles_count,
          articles_count_delta: topic_summary.articles_count_delta
        )
      end
    end

    context 'with topic_editor' do
      it 'returns only Topics belonging to topic_editor' do
        sign_in topic_editor
        get '/api/topics', params: { owned: true }
        body = response.parsed_body
        expect(response.status).to eq(200)
        expect(body['topics'].count).to eq(8)
        topic = Topic.find(body['topics'][0]['id'])
        expect(topic_editor.topic_editor_topics.exists?(topic:)).to eq(true)
      end
    end
  end

  describe '#show' do
    let!(:topic) { create(:topic) }
    let!(:topic_summary) do
      TopicSummary.create!(
        topic:,
        articles_count: 30,
        articles_count_delta: 20,
        attributed_articles_created_delta: 10,
        attributed_length_delta: 200,
        attributed_revisions_count_delta: 10,
        attributed_token_count: 6,
        average_wp10_prediction: 20.0,
        length: 900,
        length_delta: 600,
        revisions_count: 220,
        revisions_count_delta: 20,
        token_count: 300,
        token_count_delta: 200,
        classifications: []
      )
    end

    it 'renders successfully and has the expected fields' do
      get "/api/topics/#{topic.id}"
      body = response.parsed_body.with_indifferent_access
      expect(response.status).to eq(200)
      expect(body).to include(
        id: topic.id,
        name: topic.name,
        description: topic.description,
        editor_label: topic.editor_label,
        user_count: topic.user_count,
        start_date: topic.start_date,
        end_date: topic.end_date,
        slug: topic.slug,
        timepoint_day_interval: topic.timepoint_day_interval,
        articles_count: topic.articles_count,
        articles_count_delta: topic_summary.articles_count_delta
      )
    end
  end

  describe '#create' do
    it 'creates a new Topic belonging to Topic editor' do
      sign_in topic_editor
      start_date = Time.zone.now - 1.year
      end_date = Time.zone.now
      params = {
        topic: {
          name: 'My Topic',
          slug: 'my_topic',
          description: 'My topic description.',
          wiki_id: wiki.id,
          chart_time_unit: 'month',
          editor_label: 'editor',
          start_date:,
          end_date:,
          timepoint_day_interval: 30
        }
      }
      post('/api/topics', params:)
      body = response.parsed_body.with_indifferent_access
      expect(body).to include(
        name: 'My Topic',
        slug: 'my_topic',
        description: 'My topic description.',
        wiki_id: wiki.id,
        chart_time_unit: 'month',
        editor_label: 'editor',
        timepoint_day_interval: 30
      )
      topic = Topic.find(body[:id])
      expect(topic.start_date.iso8601).to eq(start_date.iso8601)
      expect(topic.end_date.iso8601).to eq(end_date.iso8601)
      expect(topic.topic_editors.first).to eq(topic_editor)
      expect(response.status).to eq(200)
    end

    it 'creates a new Topic belonging to Topic editor with CSV' do
      sign_in topic_editor
      start_date = Time.zone.now - 1.year
      end_date = Time.zone.now

      articles_csv = fixture_file_upload('spec/fixtures/csv/topic-articles-test.csv')
      users_csv = fixture_file_upload('spec/fixtures/csv/topic-articles-test.csv')

      expect_any_instance_of(Topic).to receive(:queue_users_import)

      params = {
        topic: {
          name: 'My Topic',
          slug: 'my_topic',
          description: 'My topic description.',
          wiki_id: wiki.id,
          chart_time_unit: 'month',
          editor_label: 'editor',
          start_date:,
          end_date:,
          timepoint_day_interval: 30,
          users_csv:,
          articles_csv:
        }
      }
      post('/api/topics', params:)
      body = response.parsed_body.with_indifferent_access
      expect(body).to include(
        name: 'My Topic',
        slug: 'my_topic',
        description: 'My topic description.',
        wiki_id: wiki.id,
        chart_time_unit: 'month',
        editor_label: 'editor',
        timepoint_day_interval: 30
      )
      topic = Topic.find(body[:id])
      expect(topic.start_date.iso8601).to eq(start_date.iso8601)
      expect(topic.end_date.iso8601).to eq(end_date.iso8601)
      expect(topic.topic_editors.first).to eq(topic_editor)
      expect(topic.users_csv.attached?).to eq(true)
      expect(topic.articles_csv.attached?).to eq(true)

      expect(response.status).to eq(200)
    end

    it 'returns unauthorized without current_topic_editor' do
      params = {
        name: 'My Topic',
        description: 'My topic description.'
      }
      post('/api/topics', params:)
      expect(response.status).to eq(401)
    end
  end

  describe '#update' do
    it 'updates a Topic belonging to Topic editor' do
      articles_csv = fixture_file_upload('spec/fixtures/csv/topic-articles-test.csv')
      users_csv = fixture_file_upload('spec/fixtures/csv/topic-articles-test.csv')

      expect_any_instance_of(Topic).to receive(:queue_users_import)

      sign_in topic_editor
      topic = topic_editor.topics.first
      params = {
        topic: {
          name: 'My New Topic Name',
          articles_csv:,
          users_csv:,
          classification_ids: classifications.pluck(:id)
        }
      }
      put("/api/topics/#{topic.id}", params:)
      body = response.parsed_body.with_indifferent_access
      topic.reload
      expect(body[:name]).to eq('My New Topic Name')
      expect(topic.name).to eq('My New Topic Name')
      expect(topic.classifications.count).to eq(2)
      expect(response.status).to eq(200)
    end

    it 'updates a Topic belonging to Topic editor, hashed classification_ids' do
      articles_csv = fixture_file_upload('spec/fixtures/csv/topic-articles-test.csv')
      users_csv = fixture_file_upload('spec/fixtures/csv/topic-articles-test.csv')

      expect_any_instance_of(Topic).to receive(:queue_users_import)

      sign_in topic_editor
      topic = topic_editor.topics.first
      params = {
        topic: {
          name: 'My New Topic Name',
          articles_csv:,
          users_csv:,
          classification_ids: {
            '0' => classifications.first.id,
            '1' => classifications.second.id
          }
        }
      }
      put("/api/topics/#{topic.id}", params:)
      body = response.parsed_body.with_indifferent_access
      topic.reload
      expect(body[:name]).to eq('My New Topic Name')
      expect(topic.name).to eq('My New Topic Name')
      expect(topic.classifications.count).to eq(2)
      expect(response.status).to eq(200)
    end

    it 'returns 404 without associated current_topic_editor' do
      sign_in(create(:topic_editor))
      topic = topic_editor.topics.first
      params = {
        name: 'My Topic',
        description: 'My topic description.'
      }
      expect {
        put("/api/topics/#{topic.id}", params:)
      }.to raise_error(ActiveRecord::RecordNotFound)
    end

    it 'returns unauthorized without current_topic_editor' do
      topic = topic_editor.topics.first
      params = {
        name: 'My Topic',
        description: 'My topic description.'
      }
      put("/api/topics/#{topic.id}", params:)
      expect(response.status).to eq(401)
    end
  end

  describe '#destroy' do
    it 'destroy a Topic belonging to Topic editor' do
      sign_in topic_editor
      topic = topic_editor.topics.first
      delete("/api/topics/#{topic.id}")
      expect(response.status).to eq(204)
    end

    it 'returns 404 without associated current_topic_editor' do
      sign_in(create(:topic_editor))
      topic = topic_editor.topics.first
      expect {
        delete("/api/topics/#{topic.id}")
      }.to raise_error(ActiveRecord::RecordNotFound)
    end

    it 'returns unauthorized without current_topic_editor' do
      topic = topic_editor.topics.first
      delete("/api/topics/#{topic.id}")
      expect(response.status).to eq(401)
    end
  end

  describe '#import_users' do
    it 'initiates user import for a Topic belonging to Topic editor' do
      sign_in topic_editor
      topic = topic_editor.topics.first
      expect_any_instance_of(TopicService).to receive(:import_users).and_return(true)
      get("/api/topics/#{topic.id}/import_users")
      body = response.parsed_body.with_indifferent_access
      topic.reload
      expect(body[:name]).to eq(topic.name)
      expect(response.status).to eq(200)
    end

    it 'returns 404 without associated current_topic_editor' do
      sign_in(create(:topic_editor))
      topic = topic_editor.topics.first
      expect {
        get("/api/topics/#{topic.id}/import_users")
      }.to raise_error(ActiveRecord::RecordNotFound)
    end

    it 'returns unauthorized without current_topic_editor' do
      topic = topic_editor.topics.first
      get("/api/topics/#{topic.id}/import_users")
      expect(response.status).to eq(401)
    end
  end

  describe '#import_articles' do
    it 'initiates article import for a Topic belonging to Topic editor' do
      sign_in topic_editor
      topic = topic_editor.topics.first
      expect_any_instance_of(TopicService).to receive(:import_articles).and_return(true)
      get("/api/topics/#{topic.id}/import_articles")
      body = response.parsed_body.with_indifferent_access
      topic.reload
      expect(body[:name]).to eq(topic.name)
      expect(response.status).to eq(200)
    end

    it 'returns 404 without associated current_topic_editor' do
      sign_in(create(:topic_editor))
      topic = topic_editor.topics.first
      expect {
        get("/api/topics/#{topic.id}/import_articles")
      }.to raise_error(ActiveRecord::RecordNotFound)
    end

    it 'returns unauthorized without current_topic_editor' do
      topic = topic_editor.topics.first
      get("/api/topics/#{topic.id}/import_articles")
      expect(response.status).to eq(401)
    end
  end

  describe '#generate_timepoints' do
    it 'initiates timepoint generation (force_updates=false) for a Topic belonging to Topic editor' do
      sign_in topic_editor
      topic = topic_editor.topics.first
      expect_any_instance_of(TopicService)
        .to(receive(:generate_timepoints)
              .with(force_updates: false)
              .and_return(true))
      get("/api/topics/#{topic.id}/generate_timepoints")
      body = response.parsed_body.with_indifferent_access
      topic.reload
      expect(body[:name]).to eq(topic.name)
      expect(response.status).to eq(200)
    end

    it 'initiates timepoint generation (force_updates=true) for a Topic belonging to Topic editor' do
      sign_in topic_editor
      topic = topic_editor.topics.first
      expect_any_instance_of(TopicService)
        .to(receive(:generate_timepoints)
              .with(force_updates: true)
              .and_return(true))
      get("/api/topics/#{topic.id}/generate_timepoints?force_updates=true")
      body = response.parsed_body.with_indifferent_access
      topic.reload
      expect(body[:name]).to eq(topic.name)
      expect(response.status).to eq(200)
    end

    it 'returns 404 without associated current_topic_editor' do
      sign_in(create(:topic_editor))
      topic = topic_editor.topics.first
      expect {
        get("/api/topics/#{topic.id}/generate_timepoints")
      }.to raise_error(ActiveRecord::RecordNotFound)
    end

    it 'returns unauthorized without current_topic_editor' do
      topic = topic_editor.topics.first
      get("/api/topics/#{topic.id}/generate_timepoints")
      expect(response.status).to eq(401)
    end
  end

  describe '#incremental_topic_build' do
    it 'initiates incremental topic build (force_updates=false) for a Topic belonging to Topic editor' do
      sign_in topic_editor
      topic = topic_editor.topics.first
      expect_any_instance_of(TopicService)
        .to(receive(:incremental_topic_build)
              .with(force_updates: false)
              .and_return(true))
      get("/api/topics/#{topic.id}/incremental_topic_build")
      body = response.parsed_body.with_indifferent_access
      topic.reload
      expect(body[:name]).to eq(topic.name)
      expect(response.status).to eq(200)
    end

    it 'initiates incremental topic build (force_updates=true) for a Topic belonging to Topic editor' do
      sign_in topic_editor
      topic = topic_editor.topics.first
      expect_any_instance_of(TopicService)
        .to(receive(:incremental_topic_build)
              .with(force_updates: true)
              .and_return(true))
      get("/api/topics/#{topic.id}/incremental_topic_build?force_updates=true")
      body = response.parsed_body.with_indifferent_access
      topic.reload
      expect(body[:name]).to eq(topic.name)
      expect(response.status).to eq(200)
    end

    it 'returns 404 without associated current_topic_editor' do
      sign_in(create(:topic_editor))
      topic = topic_editor.topics.first
      expect {
        get("/api/topics/#{topic.id}/incremental_topic_build")
      }.to raise_error(ActiveRecord::RecordNotFound)
    end

    it 'returns unauthorized without current_topic_editor' do
      topic = topic_editor.topics.first
      get("/api/topics/#{topic.id}/incremental_topic_build")
      expect(response.status).to eq(401)
    end
  end

  describe '#start_data_generation' do
    it 'kicks off data generation for a Topic belonging to Topic editor' do
      sign_in topic_editor
      topic = topic_editor.topics.first
      expect_any_instance_of(TopicService)
        .to(receive(:start_data_generation).and_return(:queued))
      post("/api/topics/#{topic.id}/start_data_generation")
      body = response.parsed_body.with_indifferent_access
      expect(body[:name]).to eq(topic.name)
      expect(response.status).to eq(200)
    end

    it 'returns 422 when the topic has no articles and no CSV attached' do
      sign_in topic_editor
      topic = topic_editor.topics.first
      post("/api/topics/#{topic.id}/start_data_generation")
      expect(response.status).to eq(422)
      expect(response.parsed_body).to have_key('error')
    end

    it 'returns 404 without associated current_topic_editor' do
      sign_in(create(:topic_editor))
      topic = topic_editor.topics.first
      expect {
        post("/api/topics/#{topic.id}/start_data_generation")
      }.to raise_error(ActiveRecord::RecordNotFound)
    end

    it 'returns unauthorized without current_topic_editor' do
      topic = topic_editor.topics.first
      post("/api/topics/#{topic.id}/start_data_generation")
      expect(response.status).to eq(401)
    end
  end

  describe '#topic_article_analytics' do
    # Public endpoint (no before_action gate) — anyone can hit it for any
    # topic id, including topics whose article_bags collection is empty.
    # Regression: the bag-less branch used to NoMethodError on .articles.

    it 'returns 404 when the topic has no article bag (Sentry IMPACT-VISUALIZER-1K)' do
      topic = topic_editor.topics.first
      topic.article_bags.destroy_all
      get("/api/topics/#{topic.id}/topic_article_analytics")
      expect(response.status).to eq(404)
      expect(response.parsed_body['error']).to eq('No articles found')
    end

    it 'returns 404 when the topic has a bag but no articles' do
      topic = topic_editor.topics.first
      get("/api/topics/#{topic.id}/topic_article_analytics")
      expect(response.status).to eq(404)
      expect(response.parsed_body['error']).to eq('No articles found')
    end
  end

  describe '#article_time_travel' do
    let(:topic) { topic_editor.topics.first }
    let(:start_date) { '2016-12-31' }
    let(:end_date) { '2020-12-31' }

    before do
      article = create(:article, title: 'Forest', pageid: 1,
                                 first_revision_at: Date.new(2010, 1, 1))
      create(:article_bag_article, article:, article_bag: topic.active_article_bag)
    end

    def get_time_travel(params)
      get("/api/topics/#{topic.id}/article_time_travel", params:)
    end

    it 'returns 400 when no articles are given' do
      get_time_travel(start_date:, end_date:)
      expect(response.status).to eq(400)
      expect(response.parsed_body['error']).to match(/At least one article/)
    end

    it 'returns 400 naming a title outside the active article bag' do
      get_time_travel(articles: ['Rainforest'], start_date:, end_date:)
      expect(response.status).to eq(400)
      expect(response.parsed_body['error']).to match(/Unknown articles: Rainforest/)
    end

    it 'returns 400 for a start date before August 2015' do
      get_time_travel(articles: ['Forest'], start_date: '2015-07-31', end_date:)
      expect(response.status).to eq(400)
      expect(response.parsed_body['error']).to match(/between 2015-08-01/)
    end

    it 'returns 400 for an end date in the future' do
      get_time_travel(articles: ['Forest'], start_date:, end_date: (Date.current + 2).iso8601)
      expect(response.status).to eq(400)
      expect(response.parsed_body['error']).to match(/between 2015-08-01/)
    end

    it 'returns 400 when the start date is not before the end date' do
      get_time_travel(articles: ['Forest'], start_date: end_date, end_date: start_date)
      expect(response.status).to eq(400)
      expect(response.parsed_body['error']).to match(/before end date/)
    end

    it 'returns 400 for a malformed date' do
      get_time_travel(articles: ['Forest'], start_date: 'last week', end_date:)
      expect(response.status).to eq(400)
      expect(response.parsed_body['error']).to match(/YYYY-MM-DD/)
    end

    it 'returns a snapshot per article per date' do
      allow_any_instance_of(ArticleTimeTravelService).to receive(:call).and_return(
        'Forest' => {
          start_date => { article_size: 1000, lead_section_size: 100, talk_size: 10,
                      average_daily_views: 5 },
          end_date => nil
        }
      )

      get_time_travel(articles: ['Forest'], start_date:, end_date:)

      expect(response.status).to eq(200)
      expect(response.parsed_body['Forest'][start_date]).to eq(
        'article_size' => 1000, 'lead_section_size' => 100,
        'talk_size' => 10, 'average_daily_views' => 5
      )
      expect(response.parsed_body['Forest'][end_date]).to be_nil
    end

    it 'passes the requested metrics to the service' do
      service = instance_double(ArticleTimeTravelService, call: { 'Forest' => {} })
      allow(ArticleTimeTravelService).to receive(:new).and_return(service)

      get_time_travel(articles: ['Forest'], start_date:, end_date:,
                      metrics: %w[talk_size edits_in_period])

      expect(ArticleTimeTravelService).to have_received(:new)
        .with(topic, metrics: %w[talk_size edits_in_period])
    end

    it 'returns 503 when Wikipedia rate-limits the fetch' do
      allow_any_instance_of(ArticleTimeTravelService).to receive(:call)
        .and_raise(ArticleStatsService::RateLimitError, 'slow down')

      get_time_travel(articles: ['Forest'], start_date:, end_date:)

      expect(response.status).to eq(503)
      expect(response.parsed_body['error']).to eq('slow down')
    end
  end
end
