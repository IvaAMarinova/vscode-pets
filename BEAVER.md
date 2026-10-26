# Beaver pet

This fork of VS Code Pets adds a brown **Beaver** pet and a `vscode-pets.petName` setting.

## Install

Download `vscode-pets-beaver.vsix` from the latest release, then:

```bash
code --install-extension vscode-pets-beaver.vsix --force
```

This replaces the marketplace VS Code Pets. To keep it, turn off **Auto Update** for VS Code Pets in the Extensions view.

## Use

Add to your VS Code settings and reload the window:

```json
"vscode-pets.petType": "beaver",
"vscode-pets.petColor": "brown",
"vscode-pets.petName": "Bober",
"vscode-pets.petSize": "medium"
```

Or run **Pets: Spawn additional pet** and pick **Beaver**.

## Build from source

```bash
npm install
npm run compile
npx @vscode/vsce package --no-dependencies -o vscode-pets-beaver.vsix
```
