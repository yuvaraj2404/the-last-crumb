# Studio backup

An encrypted copy of the source of the Velvet Frames films. The passphrase is not in this repository.

To open it:

```
openssl enc -d -aes-256-cbc -pbkdf2 -iter 600000 -in studio.tar.xz.enc -out studio.tar.xz
tar xf studio.tar.xz
```
