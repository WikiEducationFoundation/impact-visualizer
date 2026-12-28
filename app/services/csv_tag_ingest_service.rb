# frozen_string_literal: true

class CsvTagIngestService
  attr_reader :topic, :tags_by_article_id

  def initialize(topic:, article_tags:)
    @topic = topic
    @tags_by_article_id = Hash.new { |hash, key| hash[key] = [] }
    article_tags.each do |article_id, tags|
      @tags_by_article_id[article_id] |= tags if article_id && tags.present?
    end
  end

  def sync!
    Classification.transaction do
      topic.classifications.csv_upload.destroy_all
      classifications_by_name = create_classifications
      tags_by_article_id.each do |article_id, names|
        names.each do |name|
          ArticleClassification.create!(classification: classifications_by_name[name],
                                        article_id:, properties: [])
        end
      end
    end
  end

  private

  def create_classifications
    tags_by_article_id.values.flatten.uniq.index_with do |name|
      topic.classifications.create!(name:, source: Classification::SOURCE_CSV_UPLOAD,
                                    properties: [], prerequisites: [])
    end
  end
end
