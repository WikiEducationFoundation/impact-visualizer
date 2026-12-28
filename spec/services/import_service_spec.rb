# frozen_string_literal: true

require 'rails_helper'

describe ImportService do
  let(:topic) { create(:topic) }
  let(:import_service) { described_class.new(topic:) }

  describe '.initialize' do
    it 'initializes and has @topic variable' do
      expect(import_service).to be_a(described_class)
      expect(import_service.topic).to eq(topic)
    end
  end

  describe '#import_articles' do
    before do
      topic.articles_csv.attach(
        io: File.open('spec/fixtures/csv/topic-articles-test.csv'),
        filename: 'topic-articles-test.csv'
      )
    end

    it 'imports articles for topic', :vcr do
      import_service.import_articles
      expect(topic.article_bags.count).to eq(1)
      expect(topic.active_article_bag.name).to eq("#{topic.slug.titleize} Articles")
      expect(topic.articles.count).to eq(4)
      expect(topic.articles.pluck(:missing)).to eq([false, false, false, false])
    end

    it 'marks non-existent articles as missing', :vcr do
      topic.articles_csv.attach(
        io: File.open('spec/fixtures/csv/topic-articles-missing-test.csv'),
        filename: 'topic-articles-missing-test.csv'
      )
      import_service.import_articles
      expect(topic.article_bags.count).to eq(1)
      expect(topic.active_article_bag.name).to eq("#{topic.slug.titleize} Articles")
      expect(topic.articles.count).to eq(3)
      expect(topic.articles.pluck(:missing)).to eq([true, true, true])
    end

    it 'calls status counter methods', :vcr do
      counter = instance_double('counter')
      expect(counter).to receive(:total).once
      expect(counter).to receive(:at).exactly(4).times
      import_service.import_articles total: counter.method(:total), at: counter.method(:at)
      expect(topic.articles.count).to eq(4)
    end

    it 'raises if CSV not specified' do
      topic.articles_csv.purge
      expect {
        import_service.import_articles
      }.to raise_error(ImpactVisualizerErrors::CsvMissingForImport)
    end
  end

  describe '#import_articles with tags' do
    before do
      allow_any_instance_of(WikiActionApi).to receive(:get_page_info) do |_, title:|
        { 'title' => title }
      end
      allow_any_instance_of(Article).to receive(:update_details)
      topic.articles_csv.attach(
        io: File.open('spec/fixtures/csv/topic-articles-tags-test.csv'),
        filename: 'topic-articles-tags-test.csv'
      )
    end

    it 'creates csv_upload classifications and links them to articles' do
      import_service.import_articles
      expect(topic.classifications.csv_upload.pluck(:name)).to contain_exactly(
        'Amphibians', 'Europe', 'Endangered', 'North America'
      )
      expect(topic.article_classification_names_by_title).to eq(
        'Agile frog' => %w[Amphibians Endangered Europe],
        'Cascades frog' => ['Amphibians', 'North America'],
        'California red-legged frog' => ['Amphibians', 'Endangered', 'North America']
      )
      expect(topic.active_article_bag.article_bag_articles.joins(:article)
                  .pluck('articles.title', :centrality)).to contain_exactly(
                    ['Agile frog', 5], ['Cascades frog', nil],
                    ['California red-legged frog', 3], ['Green frog', nil]
                  )
    end

    it 'rebuilds csv tags on reimport and leaves other classifications alone' do
      import_service.import_articles
      tb_classification = topic.classifications.create!(
        name: 'From TB', source: Classification::SOURCE_TB_PAYLOAD,
        properties: [], prerequisites: []
      )
      topic.articles_csv.attach(
        io: File.open('spec/fixtures/csv/topic-articles-test.csv'),
        filename: 'topic-articles-test.csv'
      )
      described_class.new(topic: topic.reload).import_articles
      expect(topic.classifications.csv_upload.count).to eq(0)
      csv_article_classifications = ArticleClassification.joins(:classification)
        .where(classifications: { source: Classification::SOURCE_CSV_UPLOAD })
      expect(csv_article_classifications.count).to eq(0)
      expect(topic.classifications.reload).to include(tb_classification)
    end
  end

  describe '#parse_article_csv_line' do
    def parse(line)
      import_service.send(:parse_article_csv_line, line)
    end

    it 'parses title, centrality and tags' do
      expect(parse('Agile frog,5,Amphibians; Europe')).to eq(
        title: 'Agile frog', centrality: 5, tags: %w[Amphibians Europe]
      )
    end

    it 'parses tags with blank centrality' do
      expect(parse('Agile frog,,Amphibians')).to eq(
        title: 'Agile frog', centrality: nil, tags: %w[Amphibians]
      )
    end

    it 'keeps commas in titles when tags are present' do
      expect(parse('Washington, D.C.,2,Cities;;Cities')).to eq(
        title: 'Washington, D.C.', centrality: 2, tags: %w[Cities]
      )
    end

    it 'handles trailing empty tags' do
      expect(parse('Agile frog,5,')).to eq(title: 'Agile frog', centrality: 5, tags: [])
    end

    it 'keeps legacy formats working' do
      expect(parse('Agile frog,5')).to eq(title: 'Agile frog', centrality: 5, tags: [])
      expect(parse('Agile frog')).to eq(title: 'Agile frog', centrality: nil, tags: [])
      expect(parse('Dallas, Texas')).to eq(title: 'Dallas, Texas', centrality: nil, tags: [])
    end
  end

  describe '#import_users' do
    before do
      topic.users_csv.attach(
        io: File.open('spec/fixtures/csv/topic-users-test.csv'),
        filename: 'topic-users-test.csv'
      )
    end

    it 'imports users for topic', :vcr do
      import_service.import_users
      expect(topic.users.count).to eq(5)
    end

    it 'calls status counter methods', :vcr do
      counter = instance_double('counter')
      expect(counter).to receive(:total).once
      expect(counter).to receive(:at).exactly(5).times
      import_service.import_users total: counter.method(:total), at: counter.method(:at)
      expect(topic.users.count).to eq(5)
    end

    it 'raises if CSV not specified' do
      topic.users_csv.purge
      expect {
        import_service.import_users
      }.to raise_error(ImpactVisualizerErrors::CsvMissingForImport)
    end
  end
end
