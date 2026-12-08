# Autenticação: e-mail de recuperação e login com Google (CHG-012)

> **Estado (2026-12-11):** e-mail de recuperação **configurado e testado** — domínio verificado no
> Resend (região São Paulo, registros `send`, `rsend`, `resend._domainkey` e `_dmarc` na Vercel),
> SMTP no Supabase, modelo "Reset password" com o código e **Email OTP length = 6** (o app aceita 6
> dígitos; o padrão do Supabase estava 8). **Login com Google configurado (2026-12-08):** tela de
> consentimento publicada (em produção), 3 clientes OAuth (Web + Android com o SHA-1 da Play e o do
> upload do EAS), provedor Google ligado no Supabase, ID da Web no `eas.json` e na Vercel. O botão
> aparece no app a partir do build 15. O JSON do cliente fica fora do repo em
> `C:/Users/edibo/.secrets/fishingdex/`.

## 1. SMTP próprio (Resend) — obrigatório para "Esqueci minha senha"

O envio padrão do Supabase só entrega para os e-mails da equipe do projeto e tem limite baixo.

1. Conta grátis em resend.com (até 3.000 e-mails/mês) → **Domains › Add domain** `fishingdex.app`.
2. Os registros DNS (SPF/DKIM) entram na Vercel (o DNS do domínio está lá). Esperar "Verified".
3. **API Keys › Create** (permissão "Sending access").
4. Supabase › Authentication › **SMTP Settings**: Enable custom SMTP — host `smtp.resend.com`,
   porta `465`, usuário `resend`, senha = a API key, remetente `nao-responda@fishingdex.app`,
   nome `fishingdex`. (A chave é colada pelo dono da conta.)
5. Supabase › Authentication › **Email Templates › Reset Password**: assunto e corpo abaixo.

Assunto: `Seu código do fishingdex: {{ .Token }}`

```html
<h2>Trocar a senha do fishingdex</h2>
<p>Use este código no app para criar uma senha nova:</p>
<p style="font-size:28px;font-weight:700;letter-spacing:6px">{{ .Token }}</p>
<p>Ele vale por 1 hora. Se não foi você quem pediu, ignore este e-mail.</p>
<hr />
<p>
  Use this code in the app to set a new password · Usa este código en la app para crear una
  contraseña nueva.
</p>
```

## 2. Login com Google

### Google Cloud (projeto `fishingdex-516319`)

1. **Tela de consentimento OAuth**: externo, nome "fishingdex", e-mail de suporte, logo, domínio
   `fishingdex.app`, links de privacidade/termos. Escopos: `email`, `profile`, `openid`. Publicar.
2. **Credenciais › Criar ID do cliente OAuth › Aplicativo da Web** "fishingdex web":
   - Origens JavaScript: `https://fishingdex.app`
   - URIs de redirecionamento: `https://mfikwhzvkwdthfraghad.supabase.co/auth/v1/callback`
3. **Criar ID do cliente OAuth › Android** (um para cada chave):
   - pacote `com.schulzeedi.fishingdex` + SHA-1 da **chave de assinatura da Play**
     (Play Console › Integridade do app › Assinatura do app);
   - pacote `com.schulzeedi.fishingdex` + SHA-1 da **chave de upload do EAS** (`eas credentials`).

### Supabase › Authentication › Providers › Google

- Enable; Client ID = o da Web; Client Secret = o da Web (colado pelo dono da conta);
- **Authorized Client IDs**: o ID da Web (o app Android usa o ID da Web como audiência do token).
- Authentication › URL Configuration: Site URL continua `fishingdex://` (o app); Redirect URLs
  `fishingdex://**` e `https://fishingdex.app/**` (cobre o `/auth` do site).

### App e site

- `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` = ID da Web em `eas.json` (perfil production) e nas variáveis
  de ambiente do projeto na Vercel. É público (vai no app); sem ele o botão não aparece.
