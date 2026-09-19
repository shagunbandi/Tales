# Justfile for Tales

# Install dependencies
install:
    npm install

# Run the dev server
dev:
    npm run dev

# Build locally (without Docker)
build-local:
    npm run build

# Run unit tests once
test:
    npm test

# Run unit tests in watch mode
test-watch:
    npm run test:watch

# Lint the code
lint:
    npm run lint

# Format the code
format:
    npm run format

# Check formatting
format-check:
    npm run format:check

# Build the Docker image
build:
    docker build -t tales-app .

# Build and start production
prod-up:
    docker compose up -d

# Stop production
prod-down:
    docker compose down

# Follow production logs
prod-logs:
    docker compose logs -f

# Rebuild and restart production
prod-restart: prod-down prod-up

# Clean up Docker resources
clean:
    docker compose down --volumes --remove-orphans
    docker system prune -f
