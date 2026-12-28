import TopicService from "../services/topic.service";
import type {
  TimeTravelMetric,
  TimeTravelResponse,
} from "../types/time-travel.type";

export type TimeTravelBatch = {
  articles: string[];
  metrics: TimeTravelMetric[];
};

export type TimeTravelQuery = {
  startDate: string;
  endDate: string;
  batches: TimeTravelBatch[];
};

export type TimeTravelSelection = {
  articles: string[];
  startDate: string;
  endDate: string;
  metrics: TimeTravelMetric[];
};

export type TimeTravelFetchPlan =
  | { type: "none" }
  | { type: "full"; batches: TimeTravelBatch[] }
  | { type: "more"; batches: TimeTravelBatch[] };

export function batchKey(batch: TimeTravelBatch): string {
  return `${[...batch.articles].sort().join("|")}::${[...batch.metrics]
    .sort()
    .join("|")}`;
}

const ALWAYS_FETCHED: TimeTravelMetric[] = ["article_size"];

function fetchable(metrics: TimeTravelMetric[]): TimeTravelMetric[] {
  return metrics.filter((metric) => !ALWAYS_FETCHED.includes(metric));
}

export function coverageByArticle(
  batches: TimeTravelBatch[],
): Map<string, Set<TimeTravelMetric>> {
  const coverage = new Map<string, Set<TimeTravelMetric>>();
  for (const batch of batches) {
    for (const article of batch.articles) {
      const covered =
        coverage.get(article) ?? new Set<TimeTravelMetric>(ALWAYS_FETCHED);
      batch.metrics.forEach((metric) => covered.add(metric));
      coverage.set(article, covered);
    }
  }
  return coverage;
}

export function planTimeTravelFetch(
  query: TimeTravelQuery | null,
  selection: TimeTravelSelection,
): TimeTravelFetchPlan {
  if (selection.articles.length === 0) return { type: "none" };
  if (
    !query ||
    query.startDate !== selection.startDate ||
    query.endDate !== selection.endDate
  ) {
    return {
      type: "full",
      batches: [
        { articles: selection.articles, metrics: fetchable(selection.metrics) },
      ],
    };
  }

  const coverage = coverageByArticle(query.batches);
  const wanted = fetchable(selection.metrics);
  const groups = new Map<string, TimeTravelBatch>();
  for (const article of selection.articles) {
    const covered = coverage.get(article);
    const missing = covered
      ? wanted.filter((metric) => !covered.has(metric))
      : wanted;
    if (covered && missing.length === 0) continue;
    const key = missing.join("|");
    const group = groups.get(key) ?? { articles: [], metrics: missing };
    group.articles.push(article);
    groups.set(key, group);
  }

  return groups.size
    ? { type: "more", batches: [...groups.values()] }
    : { type: "none" };
}

export function applyTimeTravelFetch(
  query: TimeTravelQuery | null,
  selection: TimeTravelSelection,
): TimeTravelQuery | null {
  const plan = planTimeTravelFetch(query, selection);
  if (plan.type === "none") return query;
  if (plan.type === "more" && query) {
    return { ...query, batches: [...query.batches, ...plan.batches] };
  }
  return {
    startDate: selection.startDate,
    endDate: selection.endDate,
    batches: plan.batches,
  };
}

const ARTICLES_PER_REQUEST = 3;

export async function fetchTimeTravelBatch(
  topicId: string | number,
  batch: TimeTravelBatch,
  startDate: string,
  endDate: string,
  signal: AbortSignal,
  onProgress: (done: number) => void,
): Promise<TimeTravelResponse> {
  const result: TimeTravelResponse = {};
  onProgress(0);
  for (let i = 0; i < batch.articles.length; i += ARTICLES_PER_REQUEST) {
    const articles = batch.articles.slice(i, i + ARTICLES_PER_REQUEST);
    const data = await TopicService.getArticleTimeTravel(
      topicId,
      articles,
      startDate,
      endDate,
      batch.metrics,
      signal,
    );
    Object.assign(result, data);
    onProgress(i + articles.length);
  }
  return result;
}
