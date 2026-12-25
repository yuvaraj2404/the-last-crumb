# Studio backup

An encrypted copy of the source of the Velvet Frames films. The passphrase is not in this repository.

To open it:

```
openssl enc -d -aes-256-cbc -pbkdf2 -iter 600000 -in studio.tar.xz.enc -out studio.tar.xz
tar xf studio.tar.xz
```

Four encrypted packages for an evening of work on the Mac:

- `mac-texts.tar.enc`: the texts. Start with `mac-texts/START.md`.
- `mac-games.tar.enc`: the four games for the demo page, the name page "Nine looks", and the logo files.
- `mac-kit.tar.enc`: the films and the shop page. Its own texts are older, use the ones from `mac-texts`.
- `mac-films.tar.enc`: the studio page with its films. It may come later than the others.

```
openssl enc -d -aes-256-cbc -pbkdf2 -iter 600000 -md sha256 -in mac-texts.tar.enc -out mac-texts.tar
openssl enc -d -aes-256-cbc -pbkdf2 -iter 600000 -md sha256 -in mac-games.tar.enc -out mac-games.tar
openssl enc -d -aes-256-cbc -pbkdf2 -iter 600000 -md sha256 -in mac-kit.tar.enc -out mac-kit.tar
openssl enc -d -aes-256-cbc -pbkdf2 -iter 600000 -md sha256 -in mac-films.tar.enc -out mac-films.tar
tar xf mac-texts.tar
tar xf mac-games.tar
tar xf mac-kit.tar
tar xf mac-films.tar
```
