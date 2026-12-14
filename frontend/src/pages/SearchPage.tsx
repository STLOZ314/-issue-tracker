import { useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError, searchIssues } from "../api";
import { IssueCard } from "../components/IssueCard";
import { priorityOrAny, sortOrNewest, statusOrAny } from "../searchParams";
import { prioritySchema, statusSchema, type Issue, type Priority, type Status } from "../types";

export const PAGE_SIZE = 5;

type LoadState =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "loaded"; issues: Issue[] };

function SearchBox({ q, onSearch }: { q: string; onSearch: (q: string) => void }) {
  const [draftQ, setDraftQ] = useState(q);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSearch(draftQ.trim());
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3 sm:flex-row sm:items-end">
      <label className="flex flex-col gap-1 text-sm">
        Search words
        <Input value={draftQ} onChange={(event) => setDraftQ(event.target.value)} />
      </label>
      <Button type="submit">Search</Button>
    </form>
  );
}

type SearchResultsProps = {
  q: string;
  status: Status | "any";
  priority: Priority | "any";
  sort: "createdOn" | "-createdOn";
  page: number;
  onPage: (page: number) => void;
  onSelect?: (id: string) => void;
  onUnauthorized?: () => void | Promise<void>;
};

function SearchResults({ q, status, priority, sort, page, onPage, onSelect, onUnauthorized }: SearchResultsProps) {
  const [state, setState] = useState<LoadState>({ kind: "loading" });

  useEffect(() => {
    let ignore = false;
    const load = async () => {
      try {
        const issues = await searchIssues({
          q: q || undefined,
          status: status === "any" ? undefined : status,
          priority: priority === "any" ? undefined : priority,
          sort,
          page,
          limit: PAGE_SIZE,
        });
        if (!ignore) setState({ kind: "loaded", issues });
      } catch (error) {
        if (ignore) return;
        if (error instanceof ApiError && error.status === 401 && onUnauthorized) {
          try {
            await onUnauthorized();
          } catch (signOutError) {
            if (!ignore) {
              setState({
                kind: "error",
                message: signOutError instanceof Error ? signOutError.message : "Could not clear the expired session",
              });
            }
          }
          return;
        }
        setState({ kind: "error", message: error instanceof ApiError ? error.message : "Could not reach the server" });
      }
    };
    void load();
    return () => {
      ignore = true;
    };
  }, [q, status, priority, sort, page, onUnauthorized]);

  return (
    <>
      {state.kind === "loading" && (
        <div role="status" aria-label="Loading results" className="flex flex-col gap-3">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      )}
      {state.kind === "error" && (
        <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
          {state.message}
        </p>
      )}
      {state.kind === "loaded" && state.issues.length === 0 && (
        <p className="text-sm text-muted-foreground">No issues match your search.</p>
      )}
      {state.kind === "loaded" && state.issues.length > 0 && (
        <ul className="grid gap-4 sm:grid-cols-2">
          {state.issues.map((issue) => (
            <li key={issue._id}>
              <IssueCard issue={issue} onSelect={onSelect} />
            </li>
          ))}
        </ul>
      )}
      <div className="flex items-center gap-3">
        <Button type="button" variant="outline" size="sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>
          Previous
        </Button>
        <span className="text-sm">Page {page}</span>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={state.kind !== "loaded" || state.issues.length < PAGE_SIZE}
          onClick={() => onPage(page + 1)}
        >
          Next
        </Button>
      </div>
    </>
  );
}

type SearchPageProps = {
  onSelect?: (id: string) => void;
  onUnauthorized?: () => void | Promise<void>;
};

export function SearchPage({ onSelect, onUnauthorized }: SearchPageProps) {
  const [params, setParams] = useSearchParams();
  const [clearCount, setClearCount] = useState(0);
  const q = params.get("q") ?? "";
  const status = statusOrAny(params.get("status"));
  const priority = priorityOrAny(params.get("priority"));
  const sort = sortOrNewest(params.get("sort"));
  const rawPage = params.get("page") ?? "1";
  const parsedPage = /^\d+$/.test(rawPage) ? Number(rawPage) : 1;
  const page = Number.isSafeInteger(parsedPage) && parsedPage >= 1 ? parsedPage : 1;

  function change(changes: Record<string, string>, keepPage = false) {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(changes)) {
      if (value === "" || value === "any") next.delete(key);
      else next.set(key, value);
    }
    if (!keepPage) next.delete("page");
    setParams(next);
  }

  return (
    <section className="flex flex-col gap-4">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-accent-foreground">Find your focus</p>
        <h2 className="mt-2 text-3xl font-semibold tracking-tight">Search issues</h2>
        <p className="mt-2 text-sm text-muted-foreground">Filters stay in the address, ready to bookmark or share.</p>
      </div>
      <SearchBox key={`${q}-${clearCount}`} q={q} onSearch={(text) => change({ q: text })} />
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
        <label className="flex flex-col gap-1 text-sm">
          Status
          <NativeSelect value={status} onChange={(event) => change({ status: event.target.value })}>
            <NativeSelectOption value="any">any</NativeSelectOption>
            {statusSchema.options.map((value) => <NativeSelectOption key={value} value={value}>{value}</NativeSelectOption>)}
          </NativeSelect>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Priority
          <NativeSelect value={priority} onChange={(event) => change({ priority: event.target.value })}>
            <NativeSelectOption value="any">any</NativeSelectOption>
            {prioritySchema.options.map((value) => <NativeSelectOption key={value} value={value}>{value}</NativeSelectOption>)}
          </NativeSelect>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Sort
          <NativeSelect value={sort} onChange={(event) => change({ sort: event.target.value })}>
            <NativeSelectOption value="-createdOn">newest first</NativeSelectOption>
            <NativeSelectOption value="createdOn">oldest first</NativeSelectOption>
          </NativeSelect>
        </label>
        <Button type="button" variant="outline" onClick={() => {
          setParams({});
          setClearCount((value) => value + 1);
        }}>Clear filters</Button>
      </div>
      <SearchResults
        key={JSON.stringify([q, status, priority, sort, page])}
        q={q}
        status={status}
        priority={priority}
        sort={sort}
        page={page}
        onPage={(nextPage) => change({ page: String(nextPage) }, true)}
        onSelect={onSelect}
        onUnauthorized={onUnauthorized}
      />
    </section>
  );
}
