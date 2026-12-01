# CityFix LK web (React)

Setup
```bash
npm install
npm run dev      # http://localhost:5173
npm run build
```

How it is organised
- `src/layouts`: AuthShell (login/register), TopNavLayout (citizen, engineer), SidebarLayout (office admin, super admin)
- `src/components/ui.jsx`: Button, Field, Select, StatusPill, Logo, PageStub
- `src/context/AuthContext.jsx`: fake login, stored in localStorage. Replace with a real API later
- `src/data/departments.js`: roles and the 4 departments. Staff pages read `user.dept`
- `src/App.jsx`: all routes. Replace each `PageStub` with a real page as you build it

Build order: citizen pages, office admin, engineer, super admin and public dashboard, then connect a real backend.
