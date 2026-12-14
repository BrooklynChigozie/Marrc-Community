#!/bin/bash
# usage: ./switch.sh blue   or   ./switch.sh green
sed -i "s/marrc-\(blue\|green\)\.vercel\.app/marrc-$1.vercel.app/g" router/vercel.json
cd router && vercel --prod && cd ..
echo "Live is now: $1"
