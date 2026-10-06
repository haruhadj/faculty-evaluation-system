import { HTTPException } from "hono/http-exception";

type Page<T> = { data: T[] | null; error: { message: string } | null };

/** The caller must order by a unique key so ranges cannot reorder tied rows. */
export async function readAllRows<T>(
  fetchPage: (from: number, to: number) => PromiseLike<Page<T>>
): Promise<{ data: T[]; error: { message: string } | null }> {
  const data: T[] = [];
  for (;;) {
    const page = await fetchPage(data.length, data.length + 499);
    if (page.error) {
      throw new HTTPException(503, {
        message: "The complete dataset could not be loaded. Try again.",
      });
    }
    if (!page.data?.length) return { data, error: null };
    data.push(...page.data);
  }
}
