# Claude connector for the CRM

The Claude custom connector uses the CRM's HTTPS `/api/mcp` endpoint. An operator can upload a spreadsheet to Claude, look up schools, school contacts and programs, then preview and apply a batch. Claude reads the uploaded file and sends structured rows to the CRM. The endpoint accepts up to 25 rows per batch and expects existing school and program IDs for linked records. If a school is new, create it in a first batch and use its returned ID in a second batch.

## Setup

1. Deploy the CRM with its current PostgreSQL schema and the existing [audit log SQL](../scripts/install-audit-log.sql). Test on a database with synthetic records before enabling production access.
2. Choose one operator with the global `ADMIN` or `HEAD_OF_EDUCATION` role and a completed password setup. Set `CRM_MCP_EMPLOYEE_ID` to their `Employee.personId`. The endpoint checks the employee's current role on every call. Scoped coordinator assignments do not grant connector access.
3. Generate a dedicated secret with `openssl rand -hex 32` and set it as `CRM_MCP_TOKEN` in the deployment's secret store. Leaving either setting blank disables the endpoint. Keep authorization headers out of proxy logs and configure a request timeout and rate limit at the deployment's ingress.
4. In Claude, add a custom web connector pointing to `https://<CRM hostname>/api/mcp`. Choose **No sign in** and add the request header `Authorization` with value `Bearer <CRM_MCP_TOKEN>`. Use a connector accessible only to the designated operator. Claude Team and Enterprise connectors configured with fixed headers can share the same credential with all connector users. See the [Claude connector setup guide](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp).
5. Keep Claude's write-tool approval enabled. Verify that a lookup and a preview work, then approve and apply a synthetic batch. Confirm the CRM shows the change under the configured employee in edit history with the audit SQL installed.

## Permissions and workflow

- `search_schools`, `search_contacts`, and `list_programs` expose limited fields. Contact lookups are restricted to teachers, principals and school coordinators linked to a primary or secondary school and exclude employee and student accounts.
- `preview_import` validates school and contact additions, edits to existing records by ID, and new participations. It returns the proposed changes and a signed preview token valid for ten minutes. An operator should review each change before approving the commit in Claude.
- `commit_import` requires the same changes and preview token. It rechecks duplicates and current records inside a single transaction. A failed row rolls back the batch. If a preview expires or data changes, generate another preview.
- The preview token binds the write to the previewed plan. Human approval is handled by Claude's tool settings. The shared credential identifies the configured CRM employee, so this setup is for one operator. Rotate the token or unset it and restart the deployment to revoke access.
- Use spreadsheets limited to the fields intended for import. Uploaded spreadsheets and lookup results are processed by Claude. Post Bellum should approve this data flow before using production records.

The connector supports manual imports. The tool set exposes no deletes or SQL execution.
