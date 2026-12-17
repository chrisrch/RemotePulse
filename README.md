# AppAbsensi — Scaffolding

Monorepo starter for technical test: WFH Attendance + Employee Monitoring.

## Stack

- Backend: NestJS (TypeScript), microservices over TCP (`api-gateway`, `auth-employee-service`, `attendance-service`), raw DB drivers (`mysql2`, `pg`, `mongodb`), no ORM.
- Frontend: React + Vite + TypeScript + Tailwind CSS.
- Infra: Docker Compose for MySQL, PostgreSQL, MongoDB.

## Directory Tree

```text
AppAbsensi/
├── .env.example
├── .gitignore
├── docker-compose.yml
├── database/
│   ├── init-mysql.sql
│   ├── init-postgres.sql
│   └── init-mongo.js
├── backend/
│   ├── package.json
│   ├── tsconfig.json
│   ├── nest-cli.json
│   ├── apps/
│   │   ├── api-gateway/src/          # main.ts, app.module.ts, health.controller.ts
│   │   ├── auth-employee-service/src/ # main.ts, app.module.ts, employee.controller.ts
│   │   └── attendance-service/src/    # main.ts, app.module.ts, attendance.controller.ts
│   └── libs/shared/src/
│       ├── config/app-config.module.ts
│       ├── domain/                   # Employee, Attendance entities
│       └── database/
│           ├── database.module.ts    # DatabaseModule.register()
│           ├── db-client.type.ts
│           ├── repository.tokens.ts
│           ├── interfaces/           # IEmployeeRepository, IAttendanceRepository
│           └── adapters/
│               ├── mysql/            # MysqlEmployeeRepo, MysqlAttendanceRepo
│               ├── postgres/         # PostgresEmployeeRepo, PostgresAttendanceRepo
│               └── mongodb/          # MongoEmployeeRepo, MongoAttendanceRepo
└── frontend/
    ├── package.json
    ├── vite.config.ts
    ├── tsconfig.json
    ├── tailwind.config.js
    ├── postcss.config.js
    ├── index.html
    └── src/
        ├── main.tsx
        ├── App.tsx                   # public vs protected router skeleton
        ├── index.css
        ├── lib/api.ts                # Axios + JWT interceptors
        ├── components/               # DataTable, Modal, FileUpload, ProtectedRoute
        └── pages/                    # LoginPage, PlaceholderPage
```

## Run

```bash
cp .env.example .env
docker compose up -d

# Backend (separate terminals)
cd backend && npm install
npm run start:gateway
npm run start:auth
npm run start:attendance

# Frontend
cd frontend && npm install
npm run dev
```

Switch DB adapter by editing `DB_CLIENT=mysql|postgres|mongodb` in `.env`. No service code changes needed.

## Git Init & Initial Commits

```bash
git init
git branch -M main

git add .gitignore .env.example docker-compose.yml database/
git commit -m "chore(infra): add docker compose, env template, and db schema skeletons"

git add backend/package.json backend/tsconfig.json backend/nest-cli.json backend/libs/
git commit -m "feat(backend): scaffold shared database abstraction with swappable raw-driver repositories"

git add backend/apps/
git commit -m "feat(backend): scaffold api gateway and auth/attendance microservices"

git add frontend/
git commit -m "feat(frontend): scaffold react vite app with router, axios client, and base components"
```
