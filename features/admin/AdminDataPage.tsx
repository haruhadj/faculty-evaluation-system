import { useQuery } from "@tanstack/react-query";
import { BookOpen } from "lucide-react";
import { useState } from "react";
import { FacultyDirectory } from "@/features/admin/FacultyDirectory";
import { StudentDirectory } from "@/features/admin/StudentDirectory";
import { QuestionnaireEditor } from "@/features/admin/QuestionnaireEditor";
import {
  EmptyPanel,
  LoadingPanel,
  SearchInput,
} from "@/features/workspace/WorkspacePrimitives";
import { api } from "@/lib/api";

type Criterion = {
  id: string;
  description: string;
  weight: number | string;
  is_active: boolean;
};

type CriteriaGroup = {
  id: string;
  name: string;
  order_index: number;
  criteria: Criterion[];
};

type CriteriaResponse = { data: CriteriaGroup[] };

export type AdminDataPageType = "faculty" | "students" | "criteria";

export function AdminDataPage({ type }: { type: AdminDataPageType }) {
  if (type === "faculty") return <FacultyDirectory />;
  if (type === "students") return <StudentDirectory />;
  return <CriteriaPage />;
}

function CriteriaPage() {
  const [search, setSearch] = useState("");
  const criteria = useQuery<CriteriaResponse>({
    queryKey: ["admin", "criteria"],
    queryFn: () => api<CriteriaResponse>("/criteria"),
  });

  if (criteria.isLoading)
    return <LoadingPanel label="Loading records from Supabase…" />;
  if (criteria.error)
    return (
      <div
        role="alert"
        className="border border-destructive/40 bg-destructive-muted p-6 text-[12px] font-semibold text-destructive"
      >
        {criteria.error.message}
      </div>
    );

  const groups = criteria.data?.data ?? [];
  const searchTerm = search.toLowerCase();
  const filteredGroups = groups.filter(group =>
    [group.name, ...group.criteria.map(criterion => criterion.description)]
      .join(" ")
      .toLowerCase()
      .includes(searchTerm)
  );

  return (
    <section className="space-y-4">
      <div className="flex justify-end">
        <QuestionnaireEditor kind="category" />
      </div>
      <SearchInput
        value={search}
        onChange={setSearch}
        placeholder="Search questionnaire categories or questions…"
      />
      {filteredGroups.length === 0 ? (
        <EmptyPanel label="No questionnaire categories match your search." />
      ) : (
        filteredGroups.map(group => (
          <CriteriaGroupCard key={group.id} group={group} />
        ))
      )}
    </section>
  );
}

function CriteriaGroupCard({ group }: { group: CriteriaGroup }) {
  const activeCriteria = group.criteria.filter(
    criterion => criterion.is_active
  );
  const weight = group.criteria.reduce(
    (total, criterion) => total + Number(criterion.weight),
    0
  );

  return (
    <article className="rounded-xl border border-border bg-card p-5 sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <div className="flex gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center bg-info-muted text-info">
            <BookOpen size={18} />
          </div>
          <div>
            <h2 className="font-display text-[22px] text-foreground">
              {group.name}
            </h2>
            <p className="mt-1 text-[11px] text-muted-foreground">
              {activeCriteria.length} active of {group.criteria.length} question
              {group.criteria.length === 1 ? "" : "s"}
            </p>
          </div>
        </div>
        <span className="bg-info-muted px-3 py-1.5 text-[10px] font-extrabold text-info">
          {weight.toFixed(2)} total relative weight
        </span>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <QuestionnaireEditor
          kind="category"
          id={group.id}
          name={group.name}
          orderIndex={group.order_index}
        />
        <QuestionnaireEditor kind="question" categoryId={group.id} />
      </div>
      <ul className="mt-5 divide-y divide-border/70 border-t border-border/70">
        {group.criteria.map(criterion => (
          <li
            key={criterion.id}
            className="grid grid-cols-[1fr_auto] items-center gap-3 py-3 text-[11px] text-muted-foreground sm:grid-cols-[minmax(0,1fr)_auto_auto]"
          >
            <span className="col-span-2 sm:col-span-1">
              {criterion.description}
            </span>
            <span className="shrink-0 font-bold text-muted-foreground">
              {Number(criterion.weight).toFixed(2)} weight ·{" "}
              {criterion.is_active ? "Active" : "Inactive"}
            </span>
            <QuestionnaireEditor
              kind="question"
              id={criterion.id}
              categoryId={group.id}
              description={criterion.description}
              weight={criterion.weight}
              isActive={criterion.is_active}
            />
          </li>
        ))}
      </ul>
    </article>
  );
}
