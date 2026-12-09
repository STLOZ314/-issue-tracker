import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ApiError, suggestIssueTitle } from "../api";
import type { TitleSuggestion } from "../../../src/schemas/titleRewriteSchemas";

type Props = {
  issueId: string;
  onAccept: (title: string) => void;
  onUnauthorized: () => void | Promise<void>;
};

export function TitleRewriter({ issueId, onAccept, onUnauthorized }: Props) {
  const [loading, setLoading] = useState(false);
  const [suggestion, setSuggestion] = useState<TitleSuggestion | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function requestSuggestion() {
    setLoading(true);
    setError(null);
    setSuggestion(null);
    try {
      setSuggestion(await suggestIssueTitle(issueId));
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        try {
          await onUnauthorized();
        } catch (signOutError) {
          setError(signOutError instanceof Error ? signOutError.message : "Could not clear the expired session.");
        }
      } else {
        setError(err instanceof ApiError ? err.message : "Could not get a title suggestion. Try again.");
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col gap-2 rounded-md border p-3">
      <p className="text-sm text-muted-foreground">Suggestions use the saved issue, not unsaved edits.</p>
      <Button type="button" variant="outline" disabled={loading} onClick={() => void requestSuggestion()}>
        Suggest a clearer title
      </Button>
      {loading && <p role="status">Thinking...</p>}
      {error && <p role="alert">{error}</p>}
      {suggestion && (
        <div className="flex flex-col gap-2">
          <p>Suggested title: {suggestion.title}</p>
          <p>Reason: {suggestion.reason}</p>
          <div className="flex flex-wrap gap-2">
            <Button type="button" onClick={() => { onAccept(suggestion.title); setSuggestion(null); }}>Accept</Button>
            <Button type="button" variant="outline" onClick={() => setSuggestion(null)}>Cancel</Button>
          </div>
        </div>
      )}
    </div>
  );
}
