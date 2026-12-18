# Kill GunX

![Kill GunX](web/img/keyart.jpg)

FPS na vida real para celular, jogado **na horizontal**: a câmera é a mira, a arma 3D fica na tela, tocar atira.
Uma IA no próprio celular (MediaPipe Pose) acha as pessoas na imagem, mede a distância e sabe se o tiro pegou
na cabeça, no tronco ou num membro. **Não precisa de colete**: a IA reconhece cada jogador pelas cores da roupa
(colete colorido é opcional, só deixa mais preciso).

**Versão atual: v0.4.0 (teste)**

Novidades da v0.4: armas reais com as miras de ferro de verdade, sons de tiro gravados de armas reais,
personalização por parte da arma, braços com luva segurando a arma e animação de recarga com as mãos.

## Links de teste

- **Jogar no navegador:** https://lucasabi7.github.io/killgunx/
- **APK para Android:** https://github.com/lucasabi7/killgunx/releases/download/teste/kill-gunx-teste.apk
  (abra o arquivo no celular e permita "instalar apps desconhecidos")

## Como testar com os amigos

1. Abra o app (APK ou link no Chrome do Android) e permita a câmera. Na primeira vez a IA baixa ~20 MB.
2. **Arsenal:** escolha a arma primária (fuzis, submetralhadoras, escopetas, precisão, metralhadora) e a
   secundária (pistolas ou faca). Em **Personalizar**, toque nos pontos da arma (mira, boca, cano, empunhadura,
   cartucho, coronha) para trocar as peças. Cada peça muda os atributos (verde = melhora, vermelho = piora).
3. Uma pessoa toca em **Criar sala** e passa o código de 4 letras; os outros tocam em **Entrar**.
4. Com 3 ou mais jogadores, cada um toca em **Escanear** e aparece inteiro na câmera (selfie ou um amigo filma).
   No 1 contra 1 não precisa: qualquer pessoa na mira é o adversário.
5. O host escolhe o modo e toca em **Começar partida**.

Precisa de internet (4G serve; um celular pode rotear para os outros). Sem internet, use o **Treino**.

Controles: botão da esquerda ou tocar na tela = atirar (segurar = rajada nas automáticas) ·
**MIRA** = mira com zoom (luneta nas armas de precisão) · ↻ = recarregar · **TROCAR** = primária/secundária ·
☰ = placar e sair.

Dano: cabeça vale mais (×2 na maioria das armas, ×2,5 na AWM), membros valem 75%, e o dano cai com a distância.
Atirar sem parar abre a mira (recuo): rajadas curtas acertam mais.
Faca e mordida de zumbi só pegam até ~2 m (a IA mede).

### O que anotar nos testes
- Até que distância a IA ainda acha a pessoa (e mede certo)? Com sol? Na sombra?
- Teve acerto no jogador errado (com 3+ pessoas)? Que roupas cada um usava?
- O celular esquentou ou ficou lento? Qual modelo?
- Alguma arma forte ou fraca demais?

## Armas (v0.4)

| Categoria | Arma | Calibre | Mira original |
|---|---|---|---|
| Pistolas | Glock 17 | 9×19 mm | Entalhe em U com contorno branco + massa com ponto branco |
| Pistolas | Colt Python | .357 Magnum | Alça ajustável + rampa com inserto vermelho |
| Submetralhadoras | H&K MP5A3 | 9×19 mm | Tambor com dioptros + poste com anel de proteção |
| Fuzis | AK-47 | 7,62×39 mm | Alça tangente com entalhe + poste com orelhas |
| Fuzis | M4A1 | 5,56×45 mm | Dioptro rebatível + poste triangular A2 |
| Escopetas | Remington 870 | 12 GA | Massa de mira (bead) |
| Escopetas | IZh-43 (cano duplo) | 12 GA | Massa de mira na fita |
| Precisão | M110 SASS | 7,62×51 mm | Luneta com retícula Mil-Dot |
| Precisão | AWM | .338 Lapua Magnum | Luneta com retícula P4 |
| Metralhadoras | M249 SAW | 5,56×45 mm | Dioptro + poste |
| Corpo a corpo | Baioneta M9 | — | — |

As armas são modelos 3D procedurais (feitos em código, sem arquivos baixados), com as proporções e miras das armas
reais. Os nomes são de armas reais: para publicar na Play Store, o ideal é trocar por nomes fictícios (marcas
registradas). Os sons de tiro e de recarga são gravações em domínio público (CC0). Créditos em
[web/sounds/CREDITOS.md](web/sounds/CREDITOS.md).

## Estrutura

```
web/              app (HTML/CSS/JS puro, sem build)
  js/vision.js    IA: acha pessoas, zona do corpo, distância, "assinatura" de cor da roupa
  js/catalog.js   armas reais, acessórios por encaixe, atributos e dano
  js/gfx/         Three.js: models.js (armas, miras, acessórios), arms.js (braços e mãos), engine.js (vitrine, 1ª pessoa, recargas)
  js/host.js      regras e modos de jogo (roda no celular do host, que valida cada acerto)
  js/net.js       rede (WebRTC/PeerJS; futuramente Nearby offline)
  js/audio.js     gravações reais (sounds/) com sons sintetizados de reserva
  sounds/         tiros e recargas em mp3 (CC0)
  js/main.js      telas, arsenal, HUD, tiro, dano, XP
  vendor/ models/ Three.js, MediaPipe e o modelo de pose (tudo local, sem CDN)
android/          projeto Android (Capacitor) que embrulha web/ em APK
art/              arte (keyart.html) e gerador de ícones/splash (node art/render.cjs)
docs/ESTUDO-MULTIPLAYER.md   estudo: online x offline, como o dano chega
```

## Desenvolvimento

```bash
npm install
npm run serve        # http://localhost:8080
```

Testar várias abas no mesmo PC, sem servidor: `http://localhost:8080/?net=local`.

APK: `npx cap sync android` e depois `cd android && ./gradlew assembleDebug` (precisa do Android SDK).
O GitHub Actions gera o APK de teste automaticamente a cada push (`.github/workflows/apk.yml`).
