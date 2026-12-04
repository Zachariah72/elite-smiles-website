# Project architecture rules

- Keep public content and engagement submissions in Lovable Cloud tables protected by explicit grants and row-level policies, because administrators must update the platform without code changes.
- Derive public opportunity availability from publication state and deadline, because expired listings must close automatically and reject late applications.
- Keep applicant documents in a private storage bucket readable only by server-validated administrators, because CVs contain personal information.
- Reuse the existing `has_role` database function for authorization, because client-side admin checks are not a security boundary.
- Treat configured payment methods as instructions and support-intent records until a real payment provider is connected, because the site must never simulate transactions.
- Route public applicant-document uploads through a server-validated function that assigns private, unique paths, because anonymous storage writes cannot be safely owner-bound in the browser.

- Reuse the platform content and engagement modules inside existing pages and admin, because the membership system must remain intact.
- Resolve asset pointers through the hosted preview only on localhost, because the local development server does not serve the platform CDN route.
- Keep user-editable account fields in owner-scoped `public.profiles` rows and authorization in `public.user_roles`, because profile data must never grant privileges.
- Keep membership approval, number assignment and public verification server-enforced; issue cards only after admin approval, because registrations must not self-certify membership.
- Keep member photos private and serve them only through owner- or admin-authorized downloads, because membership photos are personal data.
