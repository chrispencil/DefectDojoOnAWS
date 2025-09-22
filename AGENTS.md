Self-Hosted Runner & Local Dojo (Agents Guide)

- Goal: Run a GitHub Actions self-hosted runner on the same EC2 host as DefectDojo, so the workflow can upload SBOM and SARIF locally to `http://127.0.0.1:8080` without exposing DefectDojo publicly.

**Topology**

- `EC2 (AL2023)` runs both:
  - `DefectDojo` (dockerized), bound to `127.0.0.1:8080`.
  - `GitHub Actions runner` as a system service with label(s) like `ec2-ddj,self-hosted`.
- `GitHub.com` orchestrates builds; the runner pulls work and talks to Dojo over localhost.

**Runner Installation (Amazon Linux 2023)**

- Create a dedicated user and install dependencies:
  - `sudo dnf install -y tar jq coreutils curl`
  - `sudo useradd -m -s /bin/bash actions || true`
  - `sudo usermod -aG docker actions`

- Switch to the runner user:
  - `sudo su - actions`

- Download and configure the runner (replace placeholders):
  - All the commands are on Github (`Settings` -> `Actions` -> `Runners` -> `New self-hosted runner`)

- Install as a service and start it:
  - `sudo ./svc.sh install`
  - `sudo ./svc.sh start`
  - Status: `sudo ./svc.sh status`

**Runner Settings**

- Labels: Add a specific label (e.g., `ec2-ddj`) and keep `self-hosted`.
- Concurrency: Default is one job at a time per runner directory.
- Permissions: The `actions` user should be non-root; Docker group membership is required for containerized tasks.

**DefectDojo Local Binding**

- Keep Dojo private by binding to loopback in `.env` (docker-compose deployment):
  - `NGINX_PORT=8080`
  - `NGINX_HOST=127.0.0.1`
  - `DD_ALLOWED_HOSTS=127.0.0.1,localhost`
  - `DD_SECURE_SSL_REDIRECT=False`
- The workflow uses:
  - `DEFECTDOJO_URL=http://127.0.0.1:8080`
  - `DEFECTDOJO_TOKEN=<YOUR_API_TOKEN>`

**Repository Secrets**

- Set under Repo Settings → Secrets and variables → Actions:
  - `DEFECTDOJO_URL`: `http://127.0.0.1:8080`
  - `DEFECTDOJO_TOKEN`: API token from DefectDojo (User → API v2 Key).

**Verifying End-to-End**

- Trigger the workflow (push to `main` or use “Run workflow”).
- Check runner logs on the EC2 host: `sudo ./svc.sh status && sudo journalctl -u actions.runner* -f` (service name may vary).
- In DefectDojo, confirm a Product and Engagement exist; Test titles come from `SOURCE_TITLE`/`OSV_TITLE` in the workflow.

**Upgrades & Maintenance**

- Stop service, download latest runner, re-run `./config.sh` only if required:
  - `sudo ./svc.sh stop`
  - Download new tarball, extract over the same directory, `sudo ./svc.sh start`.
- Rotate the GitHub runner registration token when re-registering.
- Patch and update AL2023 regularly: `sudo dnf upgrade -y`.

**Security Hardening**

- Do not expose DefectDojo externally unless necessary; prefer SSH port-forwarding for admin access.
- Limit IAM profile on the EC2 instance to the minimum required.
- Store secrets only in GitHub Secrets; never commit tokens.
- Keep the runner user unprivileged; restrict sudo; monitor logs.

**Removal / Cleanup**

- Runner:
  - `sudo su - actions -c '~/actions-runner/svc.sh stop'`
  - `sudo su - actions -c '~/actions-runner/config.sh remove --token <RUNNER_REG_TOKEN>'`
  - `sudo rm -rf /home/actions/actions-runner`
- DefectDojo containers and volumes: manage via `docker compose down` (and remove volumes only if you intend to discard data).

**Placeholders**

- Use `<PUBLIC_IP>`, `<ORG_OR_USER>`, `<REPO>`, `<RUNNER_REG_TOKEN>`, `<YOUR_API_TOKEN>` where applicable. Never paste real secrets in code or screenshots.

