# Returning visitor check

Checks that people who have been to [traqxsoftware.com](https://traqxsoftware.com) before see each new version properly. It opens every page of the old version, then every page of the new one in the same browser, with nothing cleared, and compares that with a browser that has never been there. It uses only public pages.

Run it from the Actions tab. `check.cjs` explains each mode at the top.

Chrome and Firefox only: the test version of Safari keeps nothing between pages, so it never shows the fault.
