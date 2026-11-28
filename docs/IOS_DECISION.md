# iOS Rung Decision (`OD-2`, M7.5)

- **Delivered Rung:** **Web + Android** (two-platform rung).
- **iOS Built?** **No.**
- **Reason:** The build host runs Linux (`plan/toolchain.md` §1) with no macOS / Xcode toolchain available to compile, sign, or test a Swift/iOS target.
- **Reversal Condition:** If a macOS host with Xcode is provisioned post-hackathon, the shared schemas (`packages/shared-schemas`) and prompts (`packages/shared-prompts`) can be mirrored into a Swift client under `apps/ios/` using Firebase AI Logic for Apple platforms.
- **Submission Constraint:** All submission copy (`apps/web/public/submission-text.md`) must accurately describe **Web + Android** only and must never claim iOS or a third platform.
