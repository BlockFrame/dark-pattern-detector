import os

files = ['src/content/overlay.ts', 'src/ui/NeuralCard.tsx', 'src/ui/SidePanel.tsx']

for filepath in files:
    if os.path.exists(filepath):
        with open(filepath, 'r') as f:
            content = f.read()
        
        # Replace literal backslash followed by backtick with just backtick
        content = content.replace('\\`', '`')
        
        with open(filepath, 'w') as f:
            f.write(content)
        print(f"Fixed {filepath}")
