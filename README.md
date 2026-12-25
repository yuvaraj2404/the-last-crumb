# Contest films

Encrypted. The passphrase is the same as for the branch studio-backup and is not in this repository.

```
cat mac-contest.tar.enc.part-* > mac-contest.tar.enc
openssl enc -d -aes-256-cbc -pbkdf2 -iter 600000 -md sha256 -in mac-contest.tar.enc -out mac-contest.tar
tar xf mac-contest.tar
```
