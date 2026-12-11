generate:
	cd backend && go run github.com/oapi-codegen/oapi-codegen/v2/cmd/oapi-codegen@v2.5.1 --config api/oapi-codegen.yaml api/openapi.json
	npm run generate:client

check-generated:
	python3 scripts/check_generated.py

test:
	cd backend && go test -race ./...
	npm test
	npm run build

run:
	./scripts/server.sh
