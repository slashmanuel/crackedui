# Contributing to CrackedUI

Pull requests are welcome. Nobody pushes to `main` directly, maintainers included: every change goes through a pull request and needs one approving review from a maintainer before it merges.

## Run it locally

```
npm install
npm start
```

Open http://localhost:4433/app for the desktop and http://localhost:4433/ for the landing page. There is no build step for local work; edit the files and reload.

## Making a change

1. Fork the repo and create a branch from `main`.
2. Keep each pull request to one change, and say in the description what it fixes or adds.
3. Check it in a browser before you open the pull request: the four layouts, at least one light and one dark template, and keyboard use (Tab, the arrow keys in the dock, `?` for the shortcut list).
4. Respect `prefers-reduced-motion` and `prefers-reduced-transparency` in anything that moves or blurs.

## Keys and secrets

Never commit an API key, a `.env` file or any credential. The live AI mode reads its key from your shell or from `ant auth login`; nothing secret belongs in this repo.

## License of contributions

CrackedUI is released under the Functional Source License (FSL-1.1-ALv2, see `LICENSE.md`). By opening a pull request you agree that your contribution is licensed under the same terms and that the maintainers may use it in any version of CrackedUI, paid versions included.
