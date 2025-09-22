**Ship SBOMs & OSV Findings to DefectDojo on AWS (POC)**

- Summary: Spin up DefectDojo on an Amazon Linux 2023 EC2, bind it to 127.0.0.1, register a self-hosted GitHub Actions runner on the same box, and have a workflow that uploads a CycloneDX SBOM (inventory) and OSV-Scanner findings in SARIF to DefectDojo.
- Important nuance: A plain SBOM is inventory only — it does not create findings in DefectDojo unless it embeds vulnerability data. In this POC, findings come from OSV SARIF. The SBOM is stored separately for audit/traceability.

**Repo Contents**

- `.github/workflows/security.yml`: Workflow that generates a CycloneDX SBOM (Syft) and OSV SARIF, then uploads both to DefectDojo via API.
- `index.js` + `package.json`: Tiny intentionally vulnerable Node/Express app to provide dependencies for the scanners.

**Architecture**

- EC2 (AL2023) runs Docker + Docker Compose v2.
- DefectDojo runs via Docker and listens only on `127.0.0.1:8080` (private by default).
- A self-hosted GitHub Actions runner runs on the same EC2 instance and talks to DefectDojo over localhost.
- The GitHub workflow creates and uploads:
  - CycloneDX SBOM (inventory only) using Syft.
  - OSV-Scanner SARIF (findings) using `google/osv-scanner-action`.

**Prerequisites**

- AWS EC2 instance with Amazon Linux 2023.
- Docker and Docker Compose v2 installed.
- A GitHub repository for this code.
- A self-hosted GitHub Actions runner registered to that repository and running on the same EC2 host as DefectDojo.
- DefectDojo dockerized (e.g., 2.50.x) and reachable at `http://127.0.0.1:8080` from the EC2 host.

**Setup Steps**

- Docker on AL2023: Install and enable Docker.
  - `sudo dnf install -y docker`
  - `sudo systemctl enable --now docker`
  - `sudo usermod -aG docker ec2-user` (log out/in or `newgrp docker`)
  - Check: `docker compose version`

- DefectDojo (dockerized) bound to localhost:
  - Reference: https://docs.defectdojo.com
  - Example baseline using official `docker-compose` deployment:
    - `git clone https://github.com/DefectDojo/django-DefectDojo.git`
    - `cd django-DefectDojo/docker-compose`
    - `cp .env.template .env`
    - Edit `.env` to keep it private and bound locally:
      - `NGINX_PORT=8080`
      - `NGINX_HOST=127.0.0.1`
      - `DD_ALLOWED_HOSTS=127.0.0.1,localhost`
      - `DD_SECURE_SSL_REDIRECT=False`
    - `docker compose up -d`
  - First-time superuser credentials are printed in logs; consult the official docs for the current flow. To inspect logs: `docker compose logs -f`.
  - To access the UI from your machine without exposing the instance, use SSH port-forwarding: `ssh -L 8080:127.0.0.1:8080 ec2-user@<PUBLIC_IP>` then open `http://127.0.0.1:8080` locally.

- Create a DefectDojo API token:
  - Log in to DefectDojo as an admin.
  - User Menu → API v2 Key → Generate.
  - Keep the token secret.

- Register a self-hosted GitHub Actions runner on the EC2 host:
  - Follow GitHub’s prompts under Repo Settings → Actions → Runners → New self-hosted runner.
  - Install runner as a service, label it clearly (e.g., `ec2-ddj,self-hosted`).
  - See `AGENTS.md` for step-by-step commands and tips (Amazon Linux 2023 focused).

- Add repository secrets used by the workflow:
  - `DEFECTDOJO_URL`: `http://127.0.0.1:8080`
  - `DEFECTDOJO_TOKEN`: your API token

**Workflow Behavior**

- Trigger: on push to `main` or via manual dispatch.
- Syft produces a CycloneDX JSON SBOM at `sbom-source.cdx.json`.
- OSV-Scanner runs on the lockfile and writes `osv-results.sarif`.
- The helper `upload.sh` posts artifacts to DefectDojo using `reimport-scan` first and falls back to `import-scan` to seed initial state (auto-creates product/engagement context if needed).
- Parser types used: `CycloneDX Scan` for the SBOM, `SARIF` (or `Sarif`) for OSV findings.

**Customization**

- Edit product/engagement/test titles via environment in `.github/workflows/security.yml`:
  - `PRODUCT_NAME`, `ENGAGEMENT_NAME`, `SOURCE_TITLE`, `OSV_TITLE`.
- Swap or add scanners: Grype/Trivy for SBOM-driven vulnerability findings, Dependency-Track, etc. Then use DefectDojo’s matching parsers.

**Known Nuances**

- SBOMs are inventory by default: no findings are created unless the SBOM embeds vulnerability data.
- OSV parser expects SARIF format; the action already configures this.
- If DefectDojo returns 4xx/5xx, the upload step will fail the job to keep signal strong.

**Troubleshooting**

- 401 Unauthorized: Verify `DEFECTDOJO_TOKEN` and that `DEFECTDOJO_URL` points to the instance-local URL from the runner’s perspective.
- Parser not found: The workflow tries `SARIF` and then `Sarif` to accommodate naming differences.
- Timeouts/connection: Ensure runner and Dojo are on the same host and Dojo is bound to `127.0.0.1:8080`.
- Product missing: Initial import will auto-create; reimports require matching product/engagement/test title.

**Security Notes**

- Keep DefectDojo bound to loopback unless you explicitly intend to expose it.
- Do not commit secrets; use GitHub Secrets and instance-local environment variables.
- This repo includes intentionally vulnerable code (`index.js`) for demonstration.

**References**

- DefectDojo parsers: https://docs.defectdojo.com/en/connecting_your_tools/parsers/
- DefectDojo docker-compose: https://docs.defectdojo.com/en/latest/getting_started/docker/
- OSV-Scanner Action: https://github.com/google/osv-scanner-action
- Syft: https://github.com/anchore/syft

