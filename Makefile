PORT ?= 4173
CF_PROJECT ?= pi-ui
CF_ACCOUNT_ID ?= 5d0ff5e40bbc37baed99d3c7aacd0741
JAVA_HOME ?= /usr/lib/jvm/java-21-openjdk-amd64
ANDROID_HOME ?= $(HOME)/.local/share/android-sdk

.PHONY: studio check apk deploy push

studio:
	@PORT=$$(python3 -c 'import socket,sys; p=int(sys.argv[1]); exec("while True:\n s=socket.socket()\n try:\n  s.bind((\"127.0.0.1\",p)); s.close(); print(p); break\n except OSError:\n  s.close(); p+=1")' $(PORT)); \
	echo "π-ui Studio -> http://127.0.0.1:$$PORT"; \
	exec python3 -m http.server $$PORT --bind 127.0.0.1

check:
	@python3 scripts/check_ui.py .

apk:
	@cd android && JAVA_HOME=$(JAVA_HOME) ANDROID_HOME=$(ANDROID_HOME) ./gradlew assembleRelease
	@mkdir -p exports
	@cp android/app/build/outputs/apk/release/app-release.apk exports/pi-ui.apk
	@ls -lh exports/pi-ui.apk

deploy: check
	@zsh -lic 'set -e; export CLOUDFLARE_ACCOUNT_ID="$(CF_ACCOUNT_ID)"; STAGE=/var/tmp/pi-ui-cf-stage; rm -rf "$$STAGE" && mkdir -p "$$STAGE"; rsync -a --exclude=".git" --exclude=".gitmodules" --exclude="android" --exclude="scripts" "./" "$$STAGE/"; with-env npx wrangler pages deploy "$$STAGE" --project-name="$(CF_PROJECT)" --branch=main --commit-dirty=true'

push: check
	@for r in $$(git remote); do git push "$$r" main; done
