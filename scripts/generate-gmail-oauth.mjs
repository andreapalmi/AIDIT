import {
    execFile,
} from 'node:child_process';
import fs from 'node:fs/promises';
import http from 'node:http';
import process from 'node:process';

const SCOPES = [
  'https://www.googleapis.com/auth/gmail.readonly',
];

const PORT =
  53682;

const REDIRECT_URI =
  `http://127.0.0.1:${PORT}/oauth2/callback`;

function die(
  message,
) {
  console.error(
    `\nERRORE: ${message}\n`,
  );

  process.exit(
    1,
  );
}

function openBrowser(
  url,
) {
  const platform =
    process.platform;

  if (
    platform ===
    'darwin'
  ) {
    execFile(
      'open',
      [
        url,
      ],
    );

    return;
  }

  if (
    platform ===
    'win32'
  ) {
    execFile(
      'cmd',
      [
        '/c',
        'start',
        '',
        url,
      ],
    );

    return;
  }

  execFile(
    'xdg-open',
    [
      url,
    ],
  );
}

async function loadCredentials(
  path,
) {
  const raw =
    await fs.readFile(
      path,
      'utf8',
    );

  const json =
    JSON.parse(
      raw,
    );

  const source =
    json.installed ??
    json.web;

  if (
    !source?.client_id ||
    !source?.client_secret
  ) {
    die(
      'Il file non contiene client_id/client_secret OAuth validi.',
    );
  }

  return {
    clientId:
      source.client_id,

    clientSecret:
      source.client_secret,
  };
}

async function exchangeCode(
  clientId,
  clientSecret,
  code,
) {
  const params =
    new URLSearchParams({
      client_id:
        clientId,

      client_secret:
        clientSecret,

      code,

      grant_type:
        'authorization_code',

      redirect_uri:
        REDIRECT_URI,
    });

  const response =
    await fetch(
      'https://oauth2.googleapis.com/token',
      {
        method:
          'POST',

        headers: {
          'Content-Type':
            'application/x-www-form-urlencoded',
        },

        body:
          params,
      },
    );

  const body =
    await response.json();

  if (
    !response.ok ||
    !body.refresh_token
  ) {
    die(
      `Google non ha restituito refresh_token: ${JSON.stringify(body)}`,
    );
  }

  return body.refresh_token;
}

const credentialPath =
  process.argv[2];

if (
  !credentialPath
) {
  die(
    'Uso: node scripts/generate-gmail-oauth.mjs /percorso/client_secret_....json',
  );
}

const {
  clientId,
  clientSecret,
} =
  await loadCredentials(
    credentialPath,
  );

const authUrl =
  new URL(
    'https://accounts.google.com/o/oauth2/v2/auth',
  );

authUrl.searchParams.set(
  'client_id',
  clientId,
);

authUrl.searchParams.set(
  'redirect_uri',
  REDIRECT_URI,
);

authUrl.searchParams.set(
  'response_type',
  'code',
);

authUrl.searchParams.set(
  'scope',
  SCOPES.join(
    ' ',
  ),
);

authUrl.searchParams.set(
  'access_type',
  'offline',
);

authUrl.searchParams.set(
  'prompt',
  'consent',
);

authUrl.searchParams.set(
  'include_granted_scopes',
  'true',
);

console.log(
  '\nApro Google nel browser per autorizzare SOLO la lettura Gmail.',
);

console.log(
  'Accedi con: andrea.palmisano.work@gmail.com\n',
);

console.log(
  `Se il browser non si apre, usa questo URL:\n${authUrl.toString()}\n`,
);

const code =
  await new Promise(
    (
      resolve,
      reject,
    ) => {
      const server =
        http.createServer(
          (
            req,
            res,
          ) => {
            try {
              const url =
                new URL(
                  req.url ??
                    '/',

                  REDIRECT_URI,
                );

              if (
                url.pathname !==
                '/oauth2/callback'
              ) {
                res.writeHead(
                  404,
                );

                res.end(
                  'Not found',
                );

                return;
              }

              const error =
                url.searchParams.get(
                  'error',
                );

              if (
                error
              ) {
                res.writeHead(
                  400,
                  {
                    'Content-Type':
                      'text/plain; charset=utf-8',
                  },
                );

                res.end(
                  `Autorizzazione fallita: ${error}`,
                );

                server.close();

                reject(
                  new Error(
                    error,
                  ),
                );

                return;
              }

              const receivedCode =
                url.searchParams.get(
                  'code',
                );

              if (
                !receivedCode
              ) {
                res.writeHead(
                  400,
                );

                res.end(
                  'Codice OAuth mancante.',
                );

                return;
              }

              res.writeHead(
                200,
                {
                  'Content-Type':
                    'text/html; charset=utf-8',
                },
              );

              res.end(`
                <html>
                  <body
                    style="
                      font-family:
                        -apple-system,
                        BlinkMacSystemFont,
                        sans-serif;
                      padding: 40px;
                    "
                  >
                    <h2>
                      AIDIT Gmail autorizzato.
                    </h2>

                    <p>
                      Puoi chiudere questa finestra
                      e tornare al Terminale.
                    </p>
                  </body>
                </html>
              `);

              server.close();

              resolve(
                receivedCode,
              );
            } catch (
              error
            ) {
              reject(
                error,
              );

              server.close();
            }
          },
        );

      server.listen(
        PORT,

        '127.0.0.1',

        () => {
          openBrowser(
            authUrl.toString(),
          );
        },
      );
    },
  );

const refreshToken =
  await exchangeCode(
    clientId,
    clientSecret,
    code,
  );

const secret =
  JSON.stringify({
    clientId,
    clientSecret,
    refreshToken,
  });

console.log(
  '\nAUTORIZZAZIONE COMPLETATA.',
);

console.log(
  '\nOra esegui dal progetto:',
);

console.log(
  '  firebase functions:secrets:set AIDIT_GMAIL_OAUTH',
);

console.log(
  '\nQuando Firebase chiede il valore, incolla ESATTAMENTE questa singola riga:',
);

console.log(
  '\n' +
  secret +
  '\n',
);

console.log(
  'Non condividere questa riga: contiene credenziali OAuth sensibili.\n',
);