import { useEffect, useState } from "react";
import { ApiError, searchIssues, setStatus } from "../api";
import { IssueCard } from "@/components/IssueCard";
import { type Issue, type Status } from "@/types";
import { notify} from "@/lib/notify";

type LoadState = 
  | { kind: "loading" } 
  | { kind: "error"; message: string } 
  | { kind: "loaded"; issues: Issue[] }

const alertClass = 'rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive'

type BoardPageProps = {
  onSelect: (id:string) => void
  onUnauthorized?: () => void | Promise<void>
  canChangeStatus: boolean
}

const columns: { status: Status; label: string }[] = [
  { status: "open", label: "Open" },
  { status: "in-progress", label: "In progress" },
  { status: "closed", label: "Closed" },
];

function issuesByStatus (issues:Issue[], status: Status): Issue[] {
  return issues.filter((i) => i.status === status)
}

function messageFor(error: unknown): string {
  return error instanceof ApiError ? error.message : "Could not reach the server";
}

function errorMessage(error:unknown): string {
  return error instanceof Error ? error.message : "Could not clear the expired session";
}

export function BoardPage({ onSelect, onUnauthorized, canChangeStatus }: BoardPageProps) {
  const [state, setState] = useState<LoadState>({ kind: "loading" })
  const [ actionError, setActionError ] = useState<string | null>(null)

  useEffect(() => {
    let ignore = false;
    const load = async () => {
      try {
        const issues = await searchIssues({limit:50})
        if (!ignore) setState({kind: "loaded", issues})
      } catch (error){
        if (ignore) return;
        if (error instanceof ApiError && error.status === 401 && onUnauthorized){
          try {
            await onUnauthorized();
          } catch (signOutError) {
            if (!ignore) setState({kind: 'error', message: errorMessage(signOutError)})
          }
          return;
        }
        setState({kind:'error', message:messageFor(error)})
      }
    }

    void load();
    return () => {
      ignore = true;
    }
  }, [onUnauthorized])

  async function handleStatusChange(id: string, status: Status) {
    setActionError(null)
    try {
      const update = await setStatus(id, status)
      setState((prev) => 
          prev.kind === 'loaded' ? 
          { 
            kind: 'loaded', issues: prev.issues.map((issue) => (issue._id === update._id ? update : issue)),
          } : prev
      )
      notify("Status updated")
    } catch (error) {
      if (error instanceof ApiError && error.status === 401 && onUnauthorized) {
        try {
          await onUnauthorized()
        } catch (error) {
          setActionError(errorMessage(error))
        }
        return;
      }
      setActionError(messageFor(error))
    }
  }

  return(
    <section className="flex flex-col gap-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-accent-foreground">Follow the flow</p>
        <h2 className="mt-2 text-3xl font-semibold tracking-tight">Board</h2>
        <p className="mt-2 text-sm text-muted-foreground">See where work stands across each status.</p>
      </div>

      {state.kind === 'loading' && <p role='status' className="text-sm text-muted-foreground">Loading issues...</p>}
      {state.kind === 'error' && <p role="alert" className={alertClass}>{state.message}</p>}
      {actionError && (<p role="alert" className={alertClass}>{actionError}</p>)}

      
      {state.kind === 'loaded' && (
        <div className="grid items-start gap-4 md:grid-cols-3">
          {columns.map(({status, label}) => {
            const list = issuesByStatus(state.issues, status)
            const statusId = `board-column${status}`
            return (
              <section key={status} aria-labelledby={statusId} className="min-w-0 flex flex-col gap-3 rounded-2xl border bg-muted p-4">
                <div className="flex flex-col gap-1">
                  <h3 id={statusId} className="text-base font-semibold">{label}</h3>
                  <p className="text-sm text-muted-foreground">{`${list.length} ${list.length === 1 ? 'issue' : 'issues'}`}</p>
                </div>
                
                
                {list.length === 0 ? (<p className="text-sm text-muted-foreground">Nothing here.</p>) : 
                  (
                    <ul className="flex flex-col gap-3">
                      {list.map((issue) => (
                        <li key={issue._id} className="min-w-0">
                          <IssueCard 
                            issue={issue} 
                            onSelect={onSelect}
                            onStatusChange={canChangeStatus ? (id, newStatus) => {void handleStatusChange(id, newStatus)} : undefined } 
                          />
                        </li>
                      ))}
                    </ul>
                  )}
              </section>
            )
          })}
        </div>
      )}
      

    </section>
  )
}

