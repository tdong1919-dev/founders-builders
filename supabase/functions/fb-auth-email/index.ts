import {Webhook} from 'npm:standardwebhooks@1.0.0';
import nodemailer from 'npm:nodemailer@11.4.1';
import {createAuthEmail,REPLY_TO} from './handler.mjs';
import {createGmail} from './gmail.mjs';
const secret=Deno.env.get('FB_AUTH_HOOK_SECRET'),mailer=createGmail({createTransport:nodemailer.createTransport,address:REPLY_TO,password:Deno.env.get('FB_GMAIL_APP_PASSWORD')||Deno.env.get('Facebook_gmail_app_password')});
console.info('fb-auth-config',JSON.stringify({projectMatches:Deno.env.get('SUPABASE_URL')==='https://ijvokvffhcvakaultzfk.supabase.co',signingFormat:/^(?:v1,)?whsec_[A-Za-z0-9+/=]+$/.test(secret||''),gmailReady:mailer.ready}));
Deno.serve(createAuthEmail({Webhook,secret,mailer,replyAlso:Deno.env.get('FB_REPLY_ALSO_TO'),projectUrl:Deno.env.get('SUPABASE_URL')}));
