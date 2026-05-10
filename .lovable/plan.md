
## Plan

### 1. Doctor cards & public profile page

**`src/pages/Home.tsx` and `src/pages/Doctors.tsx`**
- Drop `bio` from card UI (keep in query optional, but remove the `<p className="line-clamp-3">…{d.bio}</p>` block).
- Wrap each card in a clickable element navigating to `/doctor/:id`. Use `<button>` / `onClick={() => nav(`/doctor/${d.id}`)}` on the article, with `e.stopPropagation()` on the inner "Book Visit" button so it still routes to booking (or auth).
- Image: replace `grid place-items-center` wrapper styling so `<img>` uses `w-full h-full object-cover` (already set) inside a fixed `aspect-[4/5]` — confirm no distortion. Add `object-position: center`.
- Hide the "Book Visit" button entirely when `role === "doctor"`.

**New `src/pages/DoctorProfile.tsx`** (route `/doctor/:doctorId`)
- Public page (uses `SiteHeader`/`SiteFooter`).
- Fetch profile by id (anon RLS already allows doctor profiles).
- Verify the id has the `doctor` role via `user_roles`; if not, show "Doctor not found".
- Layout: avatar (square `aspect-square object-cover`, max-w-xs), name, specialty/title, rating, full `bio` (whitespace-pre-line), and a primary "Book Appointment" button.
- "Book Appointment" behaviour:
  - If `!user` → `nav("/auth")`.
  - If `role === "doctor"` → hide the button.
  - Else → `nav(`/book/${doctorId}`)` (reuses existing Booking page/modal flow).

**`src/App.tsx`**
- Add `import DoctorProfile from "./pages/DoctorProfile";`
- Add `<Route path="/doctor/:doctorId" element={<DoctorProfile />} />` (public, before the protected `/doctor/dashboard` routes — order doesn't conflict since paths differ).

### 2. Doctor settings & header avatar

**`src/pages/doctor/Settings.tsx`**
- Wrap the avatar preview in a fixed `h-24 w-24 aspect-square` container; the `<AvatarImage>` already uses `object-cover` via shadcn defaults — verify and add explicit `className="object-cover"` if needed.
- After successful save, `toast.success("Profile saved")` then `navigate("/doctor/dashboard")` (note: project route is `/doctor/dashboard`, not `/dashboard`).
- Add `useNavigate` import.

**`src/components/SiteChrome.tsx` (SiteHeader)**
- When `user` is logged in, fetch `profiles.avatar_url` + `full_name` (lightweight `useEffect` + state, or extend `AuthContext`).
- Simplest: small `useEffect` inside `SiteHeader` keyed on `user?.id` that loads `avatar_url`/`full_name`.
- Render an `<Avatar>` (shadcn) next to/replacing the Dashboard button trigger area: `<AvatarImage src={avatarUrl} className="object-cover" />` + `<AvatarFallback>` initials. Clicking the avatar navigates to the role's dashboard.

### 3. RBAC — hide Book buttons for doctors

Audit and gate every "Book"/"Book Now"/"Book Appointment"/"Book Visit"/"View Specialists" CTA on `role !== "doctor"`:

- `src/components/SiteChrome.tsx`: hide the header "Book Now" button when `role === "doctor"`.
- `src/pages/Home.tsx`: hide hero "Book Appointment", services "View Specialists", and per-card "Book Visit" buttons when `role === "doctor"`.
- `src/pages/Doctors.tsx`: hide per-card "Book Visit" when `role === "doctor"`.
- New `DoctorProfile.tsx`: hide "Book Appointment" when `role === "doctor"`.
- `useAuth()` already exposes `role`, so no context change needed.

### Files touched

- new: `src/pages/DoctorProfile.tsx`
- edit: `src/App.tsx`, `src/components/SiteChrome.tsx`, `src/pages/Home.tsx`, `src/pages/Doctors.tsx`, `src/pages/doctor/Settings.tsx`

### Notes

- No DB changes required: anon SELECT on doctor profiles is already in place; `bio` and `avatar_url` columns already exist.
- The existing booking flow lives at `/book/:doctorId` (protected, patient role). The "modal" requested is satisfied by reusing this existing route from the new profile page.
- Doctor dashboard route is `/doctor/dashboard` (the request mentioned `/dashboard`); will redirect there after profile save.
