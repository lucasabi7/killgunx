# Kill GunX: estudo de como jogar com os amigos

> **Atualização v0.3:** o acerto agora é decidido por uma **IA de pose (MediaPipe)** rodando no próprio celular,
> sem colete. Ela acha até 3 pessoas na imagem, diz se a mira está na cabeça, no tronco ou num membro e estima a
> distância pelo tamanho do tronco. Para saber **quem** é a pessoa, o app compara as cores da roupa com o "scan"
> que cada jogador fez no lobby (no 1 contra 1 nem precisa). A parte de rede abaixo não mudou: o celular de quem
> atira decide o acerto e o host valida e distribui o dano. As seções sobre cor de colete continuam valendo como
> modo reserva para aparelhos que não rodam a IA.

## Resumo

| Pergunta | Resposta curta |
|---|---|
| Como o celular sabe que acertou alguém? | Cada jogador usa um **colete de cor forte e única**. No tiro, o app olha os pixels no centro da mira; se a cor de um jogador ocupar a área, é acerto naquele jogador. |
| Com internet, como o dano chega no outro? | O celular do atirador manda "acertei X" para o celular do **host** (quem criou a sala), que aplica o dano e avisa todo mundo. Leva de 50 a 300 ms. **Já funciona na v0.1.** |
| Sem internet, dá? | **Sim, mas só no APK** (o navegador não deixa). Usamos **Bluetooth + Wi-Fi Direct** (Google Nearby Connections), alcance de ~50 a 100 m em campo aberto. **Fase 2.** |
| E se alguém estiver fora do alcance? | O tiro fica guardado na fila do atirador e é reenviado quando ele volta ao alcance, ou é repassado por outro celular que esteja no meio (malha). |

## 1. Detecção de acerto (o problema principal)

A câmera não sabe sozinha *quem* está na mira. Opções estudadas:

| Método | Identifica o jogador? | Funciona longe? | Custo | Situação |
|---|---|---|---|---|
| **Cor do colete** (HSV no centro da mira) | Sim, até ~6 a 8 cores distintas | ~5 a 25 m com colete grande e neon | Leve, roda em qualquer celular | **v0.1** |
| Marcador tipo QR/ArUco grande nas costas e no peito | Sim, dezenas de jogadores | ~3 a 10 m (precisa estar nítido) | Médio | v0.3 (ideia: colete com cor + marcador) |
| IA de detecção de pessoa (TensorFlow Lite / MediaPipe) | Não sozinha: só "tem uma pessoa ali" | Bom | Pesado, gasta bateria | Combinar com a cor para evitar acertar a parede |
| Infravermelho / laser (estilo laser tag) | Sim | Ótimo | Precisa de hardware extra | Fora do escopo (só celular) |

**Por que cor primeiro:** é a única que identifica o jogador sem acessório caro, roda offline no próprio celular e não depende de rede para *decidir* o acerto (só para *avisar*).

Cuidados com a cor:
- Coletes de **cores bem diferentes**: verde-limão, rosa, laranja, azul, amarelo, roxo. O lobby avisa quando duas cores ficam parecidas.
- Evite cores do cenário (verde em gramado = falso acerto). Em campo aberto, rosa, laranja e azul funcionam melhor.
- Calibre **no local e com a luz do jogo** (sol e sombra mudam a cor).
- Preto, branco e cinza não funcionam (não têm matiz).

Distância e armas: o app mede *quanto* da área da mira o colete ocupa. Isso vira regra de jogo:
- **Faca / mordida de zumbi:** o colete precisa encher mais da metade do círculo, ou seja, só funciona de perto.
- **Escopeta:** quanto mais perto, mais "chumbos" acertam (até 8 × 10 de dano).
- **Sniper:** área minúscula com zoom; sem mirar, a bala sai torta.

## 2. Arquitetura de rede

Topologia em **estrela com host autoritativo**: o celular de quem cria a sala decide vida, abates e vitória. Assim dois celulares nunca discordam do placar e fica mais difícil trapacear.

```
Atirador ──"acertei Beto, fuzil, 40% da mira"──▶ HOST
HOST: valida (vivo? time? cadência? proteção de spawn?) e aplica −12
HOST ──"Beto levou 12 de Ana, vida 64"──▶ TODOS
Celular do Beto: tela vermelha, treme, vibra, "−12 Ana · FUZIL"
```

Mensagens são minúsculas (≈100 bytes), então até 3G fraco serve.

### 2a. Com internet (v0.1, pronto)

- **WebRTC via PeerJS**: o servidor gratuito do PeerJS só faz o "aperto de mão"; depois os dados vão direto entre os celulares.
- Em 4G muitas operadoras bloqueiam conexão direta (CGNAT). O PeerJS já inclui um servidor **TURN** de reserva que repassa o tráfego. É gratuito, sem garantia.
- **Risco:** se o servidor público do PeerJS cair, ninguém cria sala. **Plano B (v0.2):** um servidor próprio pequeno (WebSocket no Fly.io/Render, ou Firebase/Supabase Realtime). Custo perto de zero para um grupo de amigos.
- Um só celular com 4G pode virar **roteador (hotspot)** para os outros: todos ficam com internet por ele.

### 2b. Sem internet em campo aberto (Fase 2, só no APK)

O navegador **não consegue** falar celular-com-celular sem internet (Web Bluetooth não aceita conexões de entrada, e o WebRTC precisa de um servidor para começar). No APK isso é possível:

| Tecnologia | Alcance real | Jogadores | Velocidade | Observação |
|---|---|---|---|---|
| **Google Nearby Connections** (Bluetooth + BLE + Wi-Fi Direct automático) | 30 a 100 m | ~8 por host (estrela) | Ótima | **Escolhida.** API pronta, só Android. |
| Hotspot do host + WebSocket local | 30 a 80 m | 8 a 10 | Ótima | Simples, mas o host precisa ligar o hotspot e os outros conectarem. Bom plano B. |
| BLE "anúncios" (broadcast) | 30 a 100 m | Ilimitado (só escuta) | Baixa (~31 bytes) | Bom para avisos curtos de dano, ruim para placar. |
| Rádio LoRa (hardware extra) | 1 a 5 km | Muitos | Muito baixa | Só se um dia quiser campo gigante. |

**Plano do APK:** um plugin Capacitor que expõe o Nearby Connections para o mesmo código JavaScript. O jogo só troca o "transporte" (`net.js` já foi escrito pensando nisso: `peer`, `local` e, no futuro, `nearby`).

### 2c. Como o dano chega se o alvo está fora do alcance

1. **Quem decide o acerto é o atirador** (ele está vendo o alvo). O evento vai com horário e um número de sequência.
2. **Fila com reenvio:** se o host não confirmar, o atirador guarda e reenvia ao reconectar. O host ignora duplicados pelo número de sequência.
3. **Malha (mesh):** qualquer celular no alcance repassa mensagens que não são para ele (o Nearby tem o modo `P2P_CLUSTER` para isso).
4. **Regra de jogo para o atraso:** se o dano chegar até 2 s atrasado, conta; acima disso o alvo pode ter se protegido, e o host descarta. O jogador "morto" atrasado vê o aviso e volta para a base.
5. **Placar final por sincronização:** cada celular guarda seu histórico; ao fim, todos sincronizam com o host e o placar é corrigido.

## 3. Modos de jogo

| Modo | Status |
|---|---|
| Mata-mata (todos contra todos) | v0.1 |
| Time contra time (azul x laranja, sem fogo amigo) | v0.1 |
| Último de pé (3 vidas) | v0.1 |
| Infecção (zumbi morde de perto ou encosta, botão FUI PEGO) | v0.1 |
| Corrida de armas (cada abate troca a arma; vence com a faca) | v0.1 |
| Treino solo (alvo = qualquer objeto colorido, sem internet) | v0.1 |
| Capture a bandeira (bandeira = QR code impresso na base) | ideia v0.3 |
| Rei da colina / zona (GPS) | ideia v0.3 |
| Escolta / VIP | ideia |

## 4. Segurança e bom senso

- Jogue em lugar aberto e combinado, longe de rua e de quem não está jogando.
- **Nunca** use réplicas de arma de verdade para segurar o celular. Em público, um celular apontado de longe pode ser confundido.
- Combine a regra "morreu, volta para a base" (o app mostra a contagem).

## 5. Próximos passos

1. **v0.1–v0.2:** detecção por cor do colete, modos de jogo, APK de teste.
2. **v0.3 (agora):** IA de pose sem colete, armas 3D por categoria, arsenal, tela de vitória e XP. Testar em campo: alcance da IA, acerto do jogador certo com 3+ pessoas, aquecimento.
3. **v0.4:** servidor próprio de reserva, reconexão automática, APK com Nearby Connections (offline), capture a bandeira.
4. **v1.0:** APK assinado, ícone e sons finais, tutorial.
