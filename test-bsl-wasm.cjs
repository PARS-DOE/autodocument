// Test BSL parser using WASM version
const TreeSitter = require('web-tree-sitter');
const Parser = TreeSitter.Parser;
const fs = require('fs');
const path = require('path');

console.log('=== BSL WASM Test ===\n');

async function test() {
    try {
        // Load WASM file
        const wasmPath = path.join(__dirname, 'node_modules', 'tree-sitter-bsl', 'tree-sitter-bsl.wasm');
        console.log('Loading WASM from:', wasmPath);

        const wasmBuffer = fs.readFileSync(wasmPath);
        console.log('WASM file size:', wasmBuffer.length, 'bytes');

        console.log('\nInitializing Parser...');
        await Parser.init();
        console.log('✓ Parser initialized\n');

        console.log('Creating parser instance...');
        const parser = new Parser();
        console.log('✓ Parser instance created\n');

        console.log('Loading BSL language from WASM...');
        const BSL = await TreeSitter.Language.load(wasmPath);
        console.log('✓ BSL language loaded\n');

        console.log('Setting language...');
        parser.setLanguage(BSL);
        console.log('✓ Parser initialized with BSL WASM\n');

        const testCode = `
// Пример процедуры
Процедура Тест(Параметр1, Параметр2) Экспорт
    Сообщить("Hello from BSL");
    Возврат Параметр1 + Параметр2;
КонецПроцедуры

Функция ПолучитьДанные() Экспорт
    Возврат "test";
КонецФункции
`;

        console.log('Parsing test code...');
        const tree = parser.parse(testCode);

        console.log('✓ Code parsed successfully');
        console.log('Root node type:', tree.rootNode.type);
        console.log('Root node children:', tree.rootNode.childCount);

        // Traverse tree
        console.log('\nTree structure:');
        function printTree(node, indent = 0) {
            const prefix = '  '.repeat(indent);
            console.log(`${prefix}${node.type} [${node.startPosition.row}:${node.startPosition.column} - ${node.endPosition.row}:${node.endPosition.column}]`);
            for (let i = 0; i < Math.min(node.childCount, 5); i++) {
                printTree(node.child(i), indent + 1);
            }
            if (node.childCount > 5) {
                console.log(`${prefix}  ... ${node.childCount - 5} more children`);
            }
        }
        printTree(tree.rootNode);

        console.log('\n✓ All tests passed!');

    } catch (error) {
        console.error('✗ Test failed:', error.message);
        console.error(error.stack);
        process.exit(1);
    }
}

test();
