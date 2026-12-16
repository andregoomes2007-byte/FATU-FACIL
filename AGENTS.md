<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- Saved data is read and written only through `src/lib/store.ts`; screens use `useAppState()` and its actions. Why: the data can later move to Lovable Cloud by changing one module.
- Invoice, installment and limit rules live as pure functions in `src/lib/finance.ts`, with money in integer cents, tested in `src/test/finance.test.ts`. Why: keeps money rules testable and free of rounding errors.
- Member colors are the `--member-N` tokens in `src/styles.css`. Why: no hard-coded colors in components.
- Cloud data goes through `src/lib/cloud.ts` (Supabase RPC functions in `docs/supabase-schema.sql`) and is only called from `src/lib/store.ts`. Every call carries the family access code; the tables themselves stay closed (RLS on, no policies). Why: the code is the only key, so no screen may query tables directly.
- Family codes are 8 characters from `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`, created in the database (`create_family`), never in the browser. Format and validation live in `src/lib/finance.ts`.
