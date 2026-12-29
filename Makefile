PORT ?= 4173

.PHONY: studio check

studio:
	@PORT=$$(python3 -c 'import socket,sys; p=int(sys.argv[1]); exec("while True:\n s=socket.socket()\n try:\n  s.bind((\"127.0.0.1\",p)); s.close(); print(p); break\n except OSError:\n  s.close(); p+=1")' $(PORT)); \
	echo "Pi-UI Graphic Studio -> http://127.0.0.1:$$PORT"; \
	exec python3 -m http.server $$PORT --bind 127.0.0.1

check:
	@python3 scripts/check_ui.py .
