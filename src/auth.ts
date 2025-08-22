import 'dotenv/config';
import fs from 'fs/promises';
import path from 'path';
import {fileURLToPath} from 'url';
import readline from 'readline';
import {google} from 'googleapis';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const {
  GOOGLE_CLIENT_ID,
  GOOGLE_CLIENT_SECRET,
  GOOGLE_SCOPES = 'https://www.googleapis.com/auth/calendar',
  TOKEN_PATH = './token.json',
} = process.env;

if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET) {
  throw new Error('Missing GOOGLE_CLIENT_ID or GOOGLE_CLIENT_SECRET');
}

export async function getOAuth2Client() {
  const oAuth2Client = new google.auth.OAuth2(
    GOOGLE_CLIENT_ID,
    GOOGLE_CLIENT_SECRET,
    // For desktop flow, this redirect is standard
    'urn:ietf:wg:oauth:2.0:oob'
  );

  // Try to load token
  try {
    const tokenRaw = await fs.readFile(path.resolve(__dirname, '..', TOKEN_PATH), 'utf8');
    oAuth2Client.setCredentials(JSON.parse(tokenRaw));
    return oAuth2Client;
  } catch {
    // No token—start interactive flow
    const authUrl = oAuth2Client.generateAuthUrl({
      access_type: 'offline',
      scope: GOOGLE_SCOPES.split(',').map(s => s.trim()),
      prompt: 'consent'
    });
    console.log('\nAuthorize this app by visiting:\n', authUrl, '\n');
    const code = await ask('Enter the code from that page here: ');
    const {tokens} = await oAuth2Client.getToken(code.trim());
    oAuth2Client.setCredentials(tokens);

    // Persist
    await fs.writeFile(path.resolve(__dirname, '..', TOKEN_PATH), JSON.stringify(tokens, null, 2), 'utf8');
    console.log(`Saved OAuth tokens to ${TOKEN_PATH}`);
    return oAuth2Client;
  }
}

function ask(question: string): Promise<string> {
  const rl = readline.createInterface({input: process.stdin, output: process.stdout});
  return new Promise(resolve => rl.question(question, ans => { rl.close(); resolve(ans); }));
}
