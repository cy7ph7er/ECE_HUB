# Android Release Signing & GitHub Actions Guide

Using a **single permanent `.jks` keystore** guarantees every future APK update installs right on top of the previous version—**no uninstall required** and all local study progress stays intact!

> **CRITICAL:** Back up your `release.keystore` file and passwords somewhere safe (e.g., encrypted password manager / private Google Drive). **Never commit `.jks` or `.keystore` files to Git.**

---

## Step 1: Generate Your Permanent Release Keystore (One-Time)

If you have Java JDK 17+ installed (or Android Studio's bundled JDK `keytool`):

```bash
keytool -genkeypair -v \
  -keystore release.keystore \
  -alias ktu-s4-ece-key \
  -keyalg RSA \
  -keysize 2048 \
  -validity 10000
```

You will be prompted for:
- **Keystore password** → save this as `KEYSTORE_PASSWORD`
- **Key password** → save this as `KEY_PASSWORD` (can be identical to keystore password)
- **Alias** → `ktu-s4-ece-key` → save this as `KEY_ALIAS`

---

## Step 2: Convert `release.keystore` to Base64

**Windows (PowerShell):**
```powershell
[Convert]::ToBase64String([IO.File]::ReadAllBytes("release.keystore")) | Set-Clipboard
```
*(This copies the exact single-line Base64 string straight to your clipboard!)*

**macOS / Linux:**
```bash
base64 -w 0 release.keystore   # Linux
base64 -i release.keystore | tr -d '\n'   # macOS
```

---

## Step 3: Add the 4 GitHub Repository Secrets

Open your GitHub repository → **Settings → Secrets and variables → Actions → New repository secret**:

| Secret Name | Value |
| --- | --- |
| `KEYSTORE_BASE64` | Single-line Base64 output from Step 2 |
| `KEYSTORE_PASSWORD` | Password used for `-keystore release.keystore` |
| `KEY_ALIAS` | `ktu-s4-ece-key` (or whatever alias you chose) |
| `KEY_PASSWORD` | Password for the key alias |

---

## Step 4: Build & Ship Signed APK Updates Automatically

- Every push to `main` automatically runs [build-android.yml](.github/workflows/build-android.yml):
  - Increments `versionCode` automatically using `${{ github.run_number }}`
  - Signs the release APK with your permanent keystore
  - Uploads **`KTU-S4-ECE-Hub-signed.apk`** as a GitHub Actions Artifact
- To publish a **GitHub Release** with the APK attached, push a version tag:
  ```bash
  git tag v1.0.0
  git push origin v1.0.0
  ```
- You can also trigger manually via **Actions → Build Signed Android APK → Run workflow** (with optional custom `version_name`).

---

## Step 5: Connect Cross-Device Cloud Sync (Optional)

1. Follow [sync-worker/README.md](sync-worker/README.md) to create a free Upstash Redis database and deploy `sync-worker/` to Cloudflare Workers.
2. Update `SYNC_API_URL` at line 6 of `sync.js` with your deployed `*.workers.dev` URL.
3. Run `npm run cap:sync`, commit, and push to `main` — your updated web app and signed Android APK will both sync seamlessly!
