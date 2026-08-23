#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

readarray -t PR1 <<'EOF'
.gitignore
.npmrc
package.json
package-lock.json
svelte.config.js
tsconfig.json
vite.config.ts
capacitor.config.ts
README.md
docs/store-packaging.md
scripts/export-app-icon.sh
scripts/patch-android-proguard.mjs
scripts/patch-capgo-notification-wash.mjs
static/app-icon.svg
static/favicon.svg
static/icon-1024.png
resources/icon.png
android
ios
src/app.d.ts
src/app.html
src/routes/+layout.svelte
src/routes/+layout.ts
src/routes/+page.svelte
src/lib/index.ts
src/lib/remotes/.gitkeep
src/lib/server/.gitkeep
src/lib/store/cookie/.gitkeep
src/lib/asset/font/.gitkeep
src/lib/asset/image/.gitkeep
src/lib/asset/image/app-icon.svg
src/lib/asset/style/app.css
src/lib/components/appearance/BrushSwitcher.svelte
src/lib/components/appearance/ThemeSwitcher.svelte
src/lib/components/shell/WashAtmosphere.svelte
src/lib/store/local-storage/theme.ts
src/lib/tool/paths.ts
src/lib/tool/wash.ts
src/lib/tool/wash-recipes.ts
src/lib/tool/wash-ripple.ts
src/lib/util/format.ts
src/lib/tool/db/schema.ts
src/lib/tool/db/types.ts
EOF

readarray -t PR2 <<'EOF'
src/lib/tool/db/repository.ts
src/lib/tool/library/artwork-lifecycle.ts
src/lib/tool/library/artwork.ts
src/lib/tool/library/folder.ts
src/lib/tool/library/scanner.ts
src/routes/(app)/library/+layout.svelte
src/routes/(app)/library/albums/+page.svelte
src/routes/(app)/library/artists/+page.svelte
src/routes/(app)/library/folders/+page.svelte
src/routes/(app)/library/genres/+page.svelte
src/routes/(app)/library/songs/+page.svelte
src/routes/(app)/library/years/+page.svelte
src/routes/(app)/settings/library/+page.svelte
EOF

readarray -t PR3 <<'EOF'
src/lib/tool/player/cast.ts
src/lib/tool/player/engine.ts
src/lib/tool/player/eq.ts
src/lib/tool/player/lyrics.ts
src/lib/tool/player/menzies-playback.ts
src/lib/tool/player/metadata-lookup.ts
src/lib/tool/player/notification-artwork.ts
src/lib/tool/player/pin.ts
src/lib/tool/player/playable-uri.ts
src/lib/tool/player/scrobble.ts
src/lib/tool/player/sleep-timer.ts
src/lib/store/state/player.ts
android/app/src/main/java/com/mariesta/menzies/mobile/music/MenziesPlaybackPlugin.java
android/app/src/main/java/com/mariesta/menzies/mobile/music/MusicPlaybackService.java
EOF

readarray -t PR4 <<'EOF'
src/lib/components/shell/AppBar.svelte
src/lib/components/shell/AppPage.svelte
src/lib/components/shell/AppShell.svelte
src/lib/components/shell/BottomNav.svelte
src/lib/components/shell/MiniPlayer.svelte
src/lib/tool/native-chrome.ts
src/routes/(app)/+layout.svelte
EOF

readarray -t PR5 <<'EOF'
src/lib/components/library/PlayStatsSections.svelte
src/lib/components/library/TrackListItem.svelte
src/lib/store/state/play-stats.ts
src/lib/tool/player/player-morph.ts
src/routes/(app)/home/+page.svelte
src/routes/(app)/queue/+page.svelte
src/routes/(app)/now-playing/+page.svelte
src/routes/(app)/playlists/+page.svelte
src/routes/(app)/playlist/[id]/+page.svelte
src/routes/(app)/album/[id]/+page.svelte
src/routes/(app)/artist/[id]/+page.svelte
src/routes/(app)/settings/+page.svelte
src/routes/(app)/settings/about/+page.svelte
src/routes/(app)/settings/appearance/+page.svelte
src/routes/(app)/settings/cast/+page.svelte
src/routes/(app)/settings/eq/+page.svelte
src/routes/(app)/settings/lyrics/+page.svelte
src/routes/(app)/settings/scrobble/+page.svelte
src/routes/(app)/settings/tags/+page.svelte
plugins/music-engine/src/index.ts
EOF

checkout_slice() {
  local branch="$1"
  local base="$2"
  local group="$3"
  local -n files="$group"
  if git show-ref --verify --quiet "refs/heads/$branch"; then
    git branch -D "$branch"
  fi
  if [ "$base" = "orphan" ]; then
    git checkout master
    git checkout -B "$branch"
  else
    git checkout "$base"
    git checkout -B "$branch"
  fi
  git checkout backup/pre-split-all -- "${files[@]}"
}

commit_slice() {
  git commit -m "$1"
}

checkout_slice pr/01-scaffold master PR1
commit_slice "chore: scaffold Menzies Music SvelteKit and Capacitor app

Add project configs, Wash UI foundation, Capacitor Android/iOS platforms, app icons, and database schema types for the local music player."
git push -f -u origin pr/01-scaffold

checkout_slice pr/02-library pr/01-scaffold PR2
commit_slice "feat: add local library scanning and artwork cache

Add folder scanning, SAF persistence, durable artwork cache with resume rehydrate, and library browse routes."
git push -f -u origin pr/02-library

checkout_slice pr/03-playback pr/02-library PR3
commit_slice "feat: add native audio playback and Android background service

Add Capgo/HTML5 dual engine, SAF cache materialize, queue player store, notification artwork, and Android foreground playback service."
git push -f -u origin pr/03-playback

checkout_slice pr/04-shell pr/03-playback PR4
commit_slice "feat: add app shell, navigation, and native chrome

Add AppShell with sticky AppPage layout, BottomNav, MiniPlayer, immersive system nav handling, and status bar safe area sync."
git push -f -u origin pr/04-shell

checkout_slice pr/05-app-ui pr/04-shell PR5
commit_slice "feat: add player UI, queue, settings, and play stats

Add now playing with GSAP morph, queue page, home play stats tabs, settings screens, and remaining browse routes."
git push -f -u origin pr/05-app-ui

git checkout backup/pre-split-all
