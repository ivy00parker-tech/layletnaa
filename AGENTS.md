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
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## App architecture
- Telegram signed initData is the identity boundary; verify its HMAC and expiry server-side before accessing private rows, because browser identity and demo roles are untrusted.
- All private mutations use the single validated server function and transactional pairing RPCs; public catalogs use the generated browser client, to keep couple data inaccessible through anonymous Data API calls.
- Browser demo state stays in memory and grants no server permissions; couple and live-room sync use a data-free Realtime broadcast doorbell plus verified polling, because Telegram identity is not a Cloud Auth session and private rows must only flow through the verified server function.
- The first app screen and its tabs live under the index content route; design tokens and reusable layout styles live in the global stylesheet.
- Game rules (keys, coins, timer, turns, session bonus) run in transactional database functions called only by the verified server function, so both phones see one consistent state.
- Telegram Bot API calls (invoices, partner pings) run server-side via a .server helper, and Stars purchases are credited only by the signed webhook route with idempotent charge ids, because client payment callbacks are forgeable. No Edge Functions.
- UI copy is bilingual through the shared language context; database content uses optional English columns with Arabic fallback, because user-written text is never machine-translated.
- Stars packs carry keys and coins (either may be 0, not both) and are credited atomically by lailatna_credit_pack, so coin-only packs and bundles share one idempotent payment path.
- Avatar media live in a shared catalog; service-only transactional RPCs enforce coin purchases and owned selections, while Stars ownership is granted only by verified idempotent Telegram webhooks so browser choices cannot unlock premium characters.
- Partner gifts reuse the Stars payload's recipient id (target self/partner/ask); "ask" sends the invoice link to the partner via the bot, and the webhook notifies payer and recipient only after a first-time credit, so no request table or client-trusted state is needed.
- Admin per-user gifts go through lailatna_admin_gift (service-only) and are logged, so balances change atomically and auditable.
- The gift advisor runs on the AI Gateway in a Telegram-verified server function, and the model may only pick from the live Store catalog (schema enum), so suggestions are always buyable.
- Browser visitors without Telegram initData see only a sign-in-with-Telegram gate (no demo roles), because identity exists only inside Telegram.
- Admin counts/lists only users with tg_verified=true, recorded with tg_verified_at after verified Telegram initData; never infer real users from nicknames or ID ranges, because seeded accounts can look genuine.
- Room controls track their own in-flight promises rather than shared loading state, so polling and unrelated actions cannot flicker or disable the entire room; balances stay server-authoritative.
- Solo room trials read published catalog cards after Telegram/PIN verification and rehearse in isolated browser memory, without spending, rewards, private session creation or partner notifications.
- Daily mission claims use a service-only transactional RPC, UTC calendar days and unique user/day/kind rows; login streaks and wallet credits are server-authoritative and trials never qualify as completed sessions.
