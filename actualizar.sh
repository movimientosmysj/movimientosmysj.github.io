#!/bin/bash
git add .
git commit -m "Actualización $(date +%Y-%m-%d)"
git push
echo "✅ Cambios subidos a GitHub Pages"
