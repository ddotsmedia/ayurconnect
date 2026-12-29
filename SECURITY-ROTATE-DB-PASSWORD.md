# Rotate the database password

The old password was committed to this repository, so treat it as public.
Removing it from the file does not remove it from git history: only changing it does.

Run on the server as root, in one SSH session, at a quiet time. New database
connections fail between step 4 and step 6, so do 4 to 6 without a pause.
Touch only the `ayurconnect` processes. Never use `pm2 restart all`, `pm2 kill`
or restart PostgreSQL: the server hosts other sites and none of this needs it.

## 1. Back up

Run GitHub Actions > Admin Tools > `backup-db-now` and check it ends with `BACKUP-VERIFIED`.

## 2. Find every place that holds the password

    cd /opt/ayurconnect
    grep -lE '^DATABASE_URL=' .env* apps/*/.env* packages/db/.env* 2>/dev/null

    # user, host, port and database, with the password hidden
    grep -h '^DATABASE_URL=' apps/api/.env | sed -E 's#(://[^:]+:)[^@]+@#\1****@#'

Also check whether the old Docker database is still running (`docker ps | grep ayurconnect-postgres`)
and whether another project on the server uses the same database user. If one does, update it too.

## 3. Make a new password and copy the settings files

    openssl rand -hex 24        # letters and digits only, safe inside a URL
    for f in <files from step 2>; do cp -p "$f" "$f.bak-rotate"; done

Keep the new password in your password manager. Do not paste it into chat, tickets or git.

## 4. Change it in the database

Use the port and user shown in step 2 (live is normally port 5432, user `ayurconnect`).

    sudo -u postgres psql -p 5432
    \password ayurconnect
    \q

`\password` prompts for the value, so it stays out of shell history.

## 5. Change it in the app settings

Open each file from step 2 in an editor (`nano apps/api/.env`) and replace only the
password part of `DATABASE_URL`.

## 6. Reload only the API

    unset DATABASE_URL          # an exported old value would override the .env file
    cd /opt/ayurconnect && pm2 reload ayurconnect-api --update-env

If a file under `apps/web` changed in step 5, also run `pm2 reload ayurconnect-web --update-env`.

## 7. Check

    curl -s https://ayurconnect.com/api/health
    curl -s 'https://ayurconnect.com/api/doctors?limit=1' | head -c 200
    pm2 logs ayurconnect-api --lines 40 --nostream | grep -i 'authentication failed'

The doctor list must load and the last command must print nothing. If authentication
fails, PM2 may be holding an old value: `pm2 env <id of ayurconnect-api> | grep -c DATABASE_URL`.
A result above 0 means it is. Export the new value for one reload
(`export DATABASE_URL=...`, then the step 6 reload), then `unset DATABASE_URL`.

## Roll back

Restore the `.bak-rotate` copies, set the old password again with `\password`, and repeat step 6.

## 8. Clean up

    rm <the .bak-rotate files>

Then run a normal deploy when convenient and confirm it succeeds (it reads `apps/api/.env`).
