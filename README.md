# PS5Gamescope

Tema dedicado ao PS5 para o Modo Jogo do Steam. O plugin usa o Decky Loader e integra a Home, a biblioteca, os menus, as notificações e os sons à interface do Steam.

## Dependências

- **Para usar o tema** — Steam no Modo Jogo com o **Decky Loader** instalado. Se ainda não tiver o Decky, execute o instalador no modo desktop e volte ao Modo Jogo. [Guia oficial de instalação do Decky Loader](https://github.com/SteamDeckHomebrew/decky-loader#-installation)
- **Para compilar e empacotar** — Node.js 22 com npm e Python 3.12 disponível como `python`. São as versões usadas na integração contínua. O `npm ci` instala as bibliotecas do projeto a partir do `package-lock.json`. O empacotamento usa a biblioteca padrão do Python.

## Compilar e empacotar

Na pasta do repositório, onde ficam `package.json` e `plugin.json`, execute os comandos abaixo.

```sh
npm ci
npm run build
npm run package
```

O build gera `dist/index.js`. O empacotamento gera `out/PS5Gamescope-v<versão>.zip`, pronto para instalar no Decky. Para validar o código, execute `npm run typecheck` e `npm test`.

## Instalar o tema pelo Decky

1. Salve o arquivo `out/PS5Gamescope-v<versão>.zip` em uma pasta acessível no dispositivo, como **Downloads**. Mantenha o arquivo compactado.
2. No Modo Jogo, abra o menu de acesso rápido (botão **⋯** no Steam Deck), entre no **Decky** pelo ícone de plugue e selecione a engrenagem.
3. Em **Geral**, habilite o **Modo desenvolvedor**.
4. Entre na aba **Desenvolvedor**, selecione **Install Plugin from ZIP File** e escolha o ZIP do PS5Gamescope.
5. Confirme a instalação e volte à Home do Steam. O tema fica ativo por padrão. Para alterar essa opção, abra **PS5Gamescope** na lista de plugins do Decky e use o controle **Themed home screen**.

## Migrar de uma instalação anterior

Desative o plugin anterior antes de habilitar o PS5Gamescope para que os dois plugins não alterem a mesma interface. Na primeira execução, o PS5Gamescope lê as preferências anteriores de `DeckHomeThemes` quando ainda não possui um arquivo de configurações próprio. Alterações novas são salvas no diretório do PS5Gamescope. Os papéis de parede anteriores continuam disponíveis.

## Origem

Derivado do [ThemeHub / Bender Themes](https://github.com/Kaal31/benderthemes). O histórico do fork foi preservado e os avisos de terceiros estão em `third-party/`. Este pacote é para uso local.
