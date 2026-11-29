# Minicurso de processamento de imagens

Projeto de processamento de imagens composto por três partes:

- **`open-cv/`**: implementação independente dos efeitos de preenchimento e desfoque, com um teste interativo.
- **`backend/`**: API FastAPI que recebe imagens e regiões, processa-as com OpenCV e salva o resultado.
- **`mobile/`**: aplicativo Expo/React Native para desenhar regiões sobre uma imagem e enviá-las à API.

## Pré-requisitos

- Python
- Node.js e npm.
- Para abrir o aplicativo: Expo Go em um celular, ou Android Studio/Android Emulator ou Xcode/iOS Simulator.

Os comandos abaixo partem da raiz do repositório. Os ambientes Python são separados por projeto.

## 1. Executar os testes OpenCV

Crie e ative um ambiente virtual e instale as dependências:

```bash
cd open-cv

python -m venv venv

venv/Scripts/activate  # Windows
source venv/bin/activate  # Linux/macOS

pip install -r requirements.txt
```

Execute o teste a partir de `open-cv/`, pois ele usa caminhos relativos para carregar a imagem e as coordenadas:

```bash
python -m unittest discover
```

## 2. Executar o backend e usar o Swagger

Abra um terminal na raiz do repositório, crie o ambiente Python do backend e instale as dependências:

```bash
cd backend
python -m venv venv

venv/Scripts/activate  # Windows
source venv/bin/activate

pip install -r requirements.txt
```

Copie o .env.template para .env:

```bash
cp .env.template .env
```

Aplique as migrações e inicie a API:

```bash
alembic upgrade head
fastapi dev
```

A documentação interativa do Swagger fica em [http://localhost:8000/docs](http://localhost:8000/docs). A API também disponibiliza ReDoc em [http://localhost:8000/redoc](http://localhost:8000/redoc).

### Enviar uma imagem pelo Swagger

1. Abra `/docs` e expanda `POST /images/`.
2. Selecione **Try it out**.
3. Escolha um arquivo para o campo `image`.
4. No campo `areas`, envie uma string com um array JSON. Cada região contém `area_coordinates` (pontos `{ "x": número, "y": número }`), `is_fill` e `intensity`. Exemplo:

   ```json
   [{"area_coordinates":[{"x":100,"y":350},{"x":200,"y":350},{"x":200,"y":450},{"x":100,"y":450}],"is_fill":true,"intensity":0}]
   ```

5. Selecione **Execute**. A resposta inclui o `id`, o nome do arquivo e uma URL relativa para a imagem processada, por exemplo `/media/<filename>`.

Para consultar os metadados da imagem, use `GET /images/{image_id}` com o `id` retornado. Para abrir a imagem processada, combine a URL relativa da resposta com `http://localhost:8000` (por exemplo, `http://localhost:8000/media/<filename>`).

O backend salva as imagens em `backend/app/media/` e usa SQLite em `backend/test.db` com a configuração padrão. Se mudar o banco de dados, configure a URL também em `backend/alembic.ini` para que a migração e a aplicação apontem para o mesmo banco.

## 3. Executar o aplicativo mobile

O backend precisa estar em execução antes de usar o envio de imagens pelo aplicativo. Em outro terminal, instale e inicie o Expo:

```bash
cd mobile
npm install
npx expo start
```

Depois, escolha como abrir o app:

- **Celular físico com Expo Go:** escaneie o QR code mostrado no terminal. O celular e o computador que executa o backend devem estar na mesma rede.
- **Emulador Android:** pressione `a` no terminal do Expo ou execute `npm run android` (requer Android Studio e um emulador configurado).
- **Simulador iOS:** pressione `i` ou execute `npm run ios` (requer macOS e Xcode).
- **Web:** execute `npm run web`.

O modo Web pode não conseguir chamar a API pelo navegador: o backend não configura CORS. O fluxo recomendado para testar a integração é Expo Go ou um simulador nativo.

### Configurar o endereço do backend no mobile

O endereço da API está atualmente definido como `http://10.112.4.243:8000` em `mobile/utils/request.ts` e `mobile/app/index.tsx`. Antes de testar em outro ambiente, substitua esse endereço nos dois arquivos pelo endereço acessível a partir do cliente:

- **Celular físico:** use o endereço IP local do computador na rede Wi-Fi, por exemplo `http://192.168.1.10:8000`.
- **Emulador Android padrão:** use `http://10.0.2.2:8000` para acessar o computador hospedeiro.
- **Simulador iOS:** normalmente é possível usar `http://localhost:8000`.

Se o celular não conseguir conectar, confirme que ambos estão na mesma rede, que o backend foi iniciado com `--host 0.0.0.0` e que o firewall permite conexões na porta `8000`.

O fluxo do app usa a imagem de exemplo incluída, permite desenhar regiões e envia cada região como área preenchida para processamento. A tela exibe a imagem retornada pela API.

## 4. Rodar tudo em conjunto

Para usar o fluxo completo, mantenha dois terminais abertos:

1. No terminal do backend, siga a configuração da seção **Executar o backend e usar o Swagger**, aplique as migrações e inicie o servidor.
2. No terminal do mobile, configure o endereço da API se necessário e inicie o Expo.
3. Abra o app no celular ou simulador, desenhe uma ou mais regiões e salve para enviá-las ao backend.

O projeto OpenCV é independente: seus testes podem ser executados separadamente, conforme a seção **Executar os testes OpenCV**.

## Verificações disponíveis

- OpenCV: `python -m unittest discover -s tests -v` (executado dentro de `open-cv/`).
- Mobile: `npm run lint` (executado dentro de `mobile/`).
- Backend: não há suíte de testes automatizados configurada no repositório; a API pode ser explorada pelo Swagger em `/docs`.
