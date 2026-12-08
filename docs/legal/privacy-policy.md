# Política de Privacidade — fishingdex

_Última atualização: 11 de dezembro de 2026_

O **fishingdex** ("app") é um diário de pesca esportiva com coleção de espécies e ranking.
Esta política explica quais dados coletamos, para quê e como você controla esses dados.

## 1. Dados que coletamos

| Dado | Para quê | Visível para outros? |
|---|---|---|
| E-mail e senha | Criar e acessar sua conta (a senha é guardada pelo provedor de autenticação, nunca em texto) | Não |
| Conta Google ou Apple (se você entrar com elas): nome e e-mail | Criar e acessar sua conta sem senha | Não (o nome vira o nome do perfil) |
| Nome e país | Seu perfil, o catálogo de espécies da sua região e o selo de país no ranking | Sim, para assinantes Pro |
| Capturas (espécie, tamanho, peso, isca, local, data) | Seu diário, a coleção (Dex), o feed e o ranking | Sim, para assinantes Pro — exceto o **local** de capturas marcadas como "Local privado" |
| Fotos das capturas | Comprovar a captura e ilustrar o diário, o feed e o ranking | Sim, para assinantes Pro |
| Curtidas | Contagem de curtidas no feed | Só a contagem |
| Quem você segue e quem segue você | Aba "Seguindo" do feed e números do perfil público | Só os totais, no perfil público |
| Bloqueios | Esconder as capturas entre você e quem você bloqueou | Não |
| Denúncia de captura | Moderação (podemos remover a captura e suspender a conta que viola os Termos) | Não |
| Token de notificação do aparelho, idioma e liga/desliga das notificações | Avisar curtidas, novos seguidores, ranking e pesqueiro aprovado | Não |
| Plano (Free/Pro) | Liberar recursos do Pro | Não |
| Localização do aparelho (aproximada) | Mostrar pesqueiros perto de você, só enquanto você usa a tela Pesqueiros | Não — usada na busca e não é guardada |
| Cadastro de pesqueiro (dono): nome, tipo, cidade, localização do pesqueiro, WhatsApp, preços, estrutura, fotos, Instagram | Divulgar o estabelecimento para os pescadores | Sim, para todos (é um anúncio público do estabelecimento) |
| Captura marcada num pesqueiro (opcional) | Ranking dos maiores peixes daquele pesqueiro | Sim, nas mesmas regras do ranking — nunca captura com "Local privado" |
| Denúncia de pesqueiro | Moderação | Não |
| Visitas e cliques na ficha de um pesqueiro | Mostrar ao dono quantas pessoas viram e chamaram (números agregados por dia) | Só os totais, para o dono |

Quem usa o plano **Free** não aparece para outros usuários (feed e ranking).

Não usamos ferramentas de análise (analytics) de terceiros e não vendemos seus dados.

Você pode **editar ou excluir** qualquer captura sua (e a foto dela) em Perfil › Minhas capturas.

## 1.2 Relatório de travamentos

Quando o app trava ou dá erro, um relatório técnico (modelo e sistema do aparelho, versão do app,
pilha de chamadas do erro e o id da sua conta, para agrupar os casos) vai para o **Sentry**, que usamos
só para corrigir falhas. O relatório não leva e-mail, nome, fotos nem localização.

## 1.1 Anúncios (plano Free)

No plano Free o app mostra anúncios do **Google AdMob**. Para exibir e medir anúncios, o Google
coleta o **identificador de publicidade** do aparelho, o endereço IP (do qual estima a região
aproximada), informações do aparelho e interações com os anúncios, conforme a
[política de privacidade do Google](https://policies.google.com/privacy) e a
[forma como o Google usa dados de apps parceiros](https://policies.google.com/technologies/partner-sites).
Onde a lei exige (ex.: Europa e Reino Unido), pedimos seu consentimento antes. Você pode redefinir
ou excluir o identificador de publicidade nas configurações do Android. O plano **Pro** não tem
anúncios.

## 2. Onde os dados ficam

Os dados são armazenados no **Supabase** (banco de dados, autenticação e armazenamento de fotos),
contratado como operador, com acesso protegido por regras de segurança por usuário. As
comunicações são criptografadas (HTTPS).

## 3. Permissões do aparelho

- **Câmera:** só quando você toca em "Tirar foto" para fotografar uma captura.
- **Fotos:** a escolha de imagem usa o seletor de fotos do sistema; o app só recebe a foto que você escolher.
- **Mapa:** o mapa dos pesqueiros é carregado de serviços de terceiros (biblioteca MapLibre pela
  CDN jsDelivr e mapas do OpenFreeMap, com dados do OpenStreetMap). Como em qualquer página da web,
  eles recebem o endereço IP de quem abre o mapa; o fishingdex não envia seus dados a eles.
- **Localização:** só "enquanto o app está em uso", nunca em segundo plano. Aproximada para listar
  pesqueiros perto de você; precisa só quando o dono toca em "usar minha localização" para marcar o
  pesqueiro no mapa. Você pode negar e buscar pelo nome ou pela cidade.

## 4. Assinatura Pro e plano Parceiro

A assinatura Pro é cobrada pelo Google Play e gerenciada pelo RevenueCat (que recebe o id da sua
conta e o status da assinatura). O fishingdex não recebe nem guarda dados de cartão. Cancele quando
quiser em Google Play › Pagamentos e assinaturas; o Pro continua até o fim do período pago.

O plano **Parceiro** dos pesqueiros é assinado no site e cobrado pelo **Stripe**, que processa o
pagamento; o fishingdex guarda só o id do cliente e da assinatura no Stripe, o status e a validade
do plano — nunca dados de cartão.

## 5. Seus direitos e exclusão da conta

Você pode editar nome e país no Perfil. Para **excluir a conta e todos os dados** (perfil,
capturas, fotos, curtidas, seguidores, bloqueios, notificações e coleção), use **Perfil › Excluir
conta** no app — a exclusão é imediata
e definitiva. Se não tiver mais acesso ao app, peça a exclusão pelo e-mail abaixo informando o
e-mail da conta; atendemos em até 7 dias.

Base legal (LGPD): execução do serviço que você solicitou ao criar a conta.

## 6. Crianças

O app não é direcionado a menores de 13 anos.

## 7. Mudanças

Mudanças nesta política serão publicadas nesta página, com a data de atualização.

## 8. Contato

contato@fishingdex.app (ou edersonschulze@gmail.com)

---

# Privacy Policy — fishingdex (English)

_Last updated: December 11, 2026_

**fishingdex** is a sport fishing log with a species collection and a ranking.

- **What we collect:** email and password (account) — or name and email from Google/Apple if you
  sign in with them —, name and country (profile, regional catalog, country badge), catches
  (species, size, weight, lure, spot, date), catch photos, likes, who you follow and block, catch
  reports, your plan and, for notifications, the device push token, language and on/off setting.
  You can edit or delete any of your catches. Pro subscribers can see other Pro anglers' name, country, catches and photos — never the
  spot of catches marked "Private spot". Free users are not shown to others.
- **Ads (Free plan):** Google AdMob shows ads and collects the advertising ID, IP address
  (approximate region), device info and ad interactions under Google's privacy policy; consent is
  requested where required by law. Pro has no ads. No third-party analytics; we don't sell data.
- **Storage:** Supabase (database, authentication and photo storage), protected by per-user
  security rules; all traffic uses HTTPS.
- **Crash reports:** when the app crashes, a technical report (device model and OS, app version,
  error stack and your account id) goes to Sentry, only to fix bugs — no email, name, photos or location.
- **Moderation:** reported catches can be removed and accounts that break the Terms can be suspended.
- **Fishing spots:** the app uses your device's approximate location only while you use the
  Fishing spots screen, to list nearby spots; it is not stored. Spot owners publish their
  listing (name, type, city, spot location, WhatsApp, prices, amenities, photos, Instagram) to
  everyone. Owners see daily totals of views and taps on their listing. If you tag a spot on a
  catch, it can appear in that spot's ranking (same rules as the main ranking; never private catches).
- **Device permissions:** camera only when you tap "Take photo"; photos through the system picker;
  location only while the app is in use (never in the background), and you can deny it. The fishing
  spots map is loaded from third-party services (MapLibre via the jsDelivr CDN and OpenFreeMap maps,
  OpenStreetMap data), which receive your IP address like any web request.
- **Pro:** billed by Google Play and managed by RevenueCat (which receives your account id and
  subscription status); fishingdex never receives card data. Cancel anytime in Google Play.
- **Partner plan (fishing spots):** subscribed on the website and charged by Stripe; we keep only the
  Stripe customer/subscription ids, status and expiry — never card data.
- **Account deletion:** **Profile › Delete account** in the app deletes your account and all data
  immediately. Without app access, email us from the account's address and we delete within 7 days.
- **Children:** the app is not directed to children under 13.
- **Contact:** contato@fishingdex.app (or edersonschulze@gmail.com)
