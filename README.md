# Relatix

An offline desktop application for creating and managing Entity-Relationship (ER) diagrams using Chen notation.

**Official Website:** https://60887433.relatix-9hp.pages.dev/

**Download:** [Get the Latest Release](https://github.com/SuryavanshiNikhil/Relatix/releases/latest)

**Version:** v0.1.1  
**Platform:** Windows 10/11 (64-bit)  
**License:** Proprietary

## About

Relatix helps you design database structures visually. You can create entities, attributes, and relationships, organize your diagrams, validate your database structure, and generate SQL.

It is an offline desktop application built for students, developers, and database designers.

## Features

- **ER Diagram Editor:** Create and edit diagrams using Chen notation.
- **Project Creation:** Create projects using a guided wizard or manual builder.
- **Entity Management:** Add entities, attributes, and relationships.
- **Automatic Layout:** Arrange diagram elements automatically.
- **Project Management:** Save, reopen, search, and manage projects.
- **Import Project:** Import existing Relatix JSON projects while preserving diagram layouts.
- **Validation:** Check database structures for errors.
- **SQL Generation:** Generate SQL from your database design.
- **Multiple Export Formats:** Export diagrams as PNG, SVG, and PDF.
- **JSON Export:** Export projects for backup and sharing.
- **Offline Support:** Work locally without requiring an internet connection.

## Screenshots

<!-- Add actual Relatix application screenshots here. -->

## Installation

1. Visit the [Official Website](https://60887433.relatix-9hp.pages.dev/).
2. Download the latest Windows installer.
3. Run the downloaded `.exe` file.
4. Follow the installation instructions.
5. Open Relatix and start creating your diagrams.

## System Requirements

- Windows 10 or Windows 11 (64-bit)
- Node.js 24.x (development only)
- Python 3.13.x (development only)

## Development Setup

If you want to run Relatix from its source code, follow these steps.

### 1. Clone the Repository

```powershell
git clone https://github.com/SuryavanshiNikhil/Relatix.git
cd Relatix
```

### 2. Install Dependencies

```powershell
npm install
py -3.13 -m venv backend\.venv
backend\.venv\Scripts\python.exe -m pip install --upgrade pip
backend\.venv\Scripts\python.exe -m pip install -r backend\requirements.lock
```

### 3. Start the Application

```powershell
npm run dev
```

This command starts the backend, frontend, and Electron desktop application.

The development script automatically checks the local Python environment, loads the development configuration, starts the backend, and launches the application.

### Backend Smoke Check

To check whether the backend starts correctly without opening the application:

```powershell
node scripts/dev.mjs --smoke
```

## Testing

Run the following commands to verify the application.

**Run Tests:**

```powershell
npm test
```

**Type Checking:**

```powershell
npm run typecheck
```

**Linting:**

```powershell
npm run lint
```

**Contract Checks:**

```powershell
npm run check:contracts
```

**Build:**

```powershell
npm run build
```

**End-to-End Tests:**

```powershell
npm run test:e2e
```

## Backend Packaging

To build the backend executable:

```powershell
npm run build:backend
```

The backend is packaged as a PyInstaller sidecar for the Windows desktop application.

## Project Technology

- Electron
- React
- TypeScript
- FastAPI
- Python
- SQLite
- ELK.js

## License

Copyright (c) 2026 Relatix. All rights reserved.

This repository is proprietary. Public access to the source code does not grant permission to use, modify, redistribute, or commercially exploit the software.

See the [LICENSE](LICENSE) file for details.

## Release

For the latest version, installer, and release notes, visit:

[Relatix GitHub Releases](https://github.com/SuryavanshiNikhil/Relatix/releases)

---

**Relatix — Design your database visually.**
