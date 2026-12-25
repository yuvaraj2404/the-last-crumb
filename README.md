# Work that moved to the Mac

Encrypted, same passphrase as the branch studio-backup. Not in this repository.

```
cat now.tar.enc.part-* > now.tar.enc
openssl enc -d -aes-256-cbc -pbkdf2 -iter 600000 -md sha256 -in now.tar.enc -out now.tar && tar xf now.tar
```

Start with `now/NOW.md`. Later `blink.mp4.enc` appears here too, opened with the same openssl line.
