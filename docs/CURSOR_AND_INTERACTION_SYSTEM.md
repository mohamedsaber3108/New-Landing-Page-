# Cursor and interaction

Decision: keep the native cursor. No custom cursor.

Reasons:
- Most visitors are on phones, where there is no cursor.
- A cursor that follows the mouse runs script on every pointer move. That adds main-thread work, and main-thread time is already the weak point on Arabic Docs mobile.
- A custom cursor can hide the system cursor size and contrast settings that some users rely on.

What the site uses (`app/`, `components/`): `cursor:pointer` on 20 clickable non-link elements, `not-allowed` on disabled controls, `progress` while a form is sending, `default` once.

Interaction rules already in place: visible focus rings, hover and focus transitions of 160 ms, keyboard navigation of menus and the Docs search dialog (`e2e/nav-a11y.spec.mjs`).
