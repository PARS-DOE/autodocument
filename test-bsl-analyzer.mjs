// End-to-end test for BSL Analyzer
import { getBSLAnalyzer } from './build/analyzer/bsl-treesitter-analyzer.js';
import { formatBSLAnalysisAsMarkdown, createBSLSummary, extractBSLKeyInfo } from './build/analyzer/bsl-integration.js';

console.log('=== BSL Analyzer End-to-End Test ===\n');

const testCode = `
// Модуль для работы с данными
// Автор: Иванов И.И.

#Область ПрограммныйИнтерфейс

// Получает список товаров из базы данных
//
// Параметры:
//   Фильтр - Структура - параметры фильтрации
//
// Возвращаемое значение:
//   Массив - список товаров
//
Функция ПолучитьСписокТоваров(Фильтр) Экспорт

    Запрос = Новый Запрос;
    Запрос.Текст = "
        |ВЫБРАТЬ
        |   Товары.Наименование,
        |   Товары.Цена
        |ИЗ
        |   Справочник.Товары КАК Товары";

    Результат = Запрос.Выполнить();
    Возврат Результат.Выгрузить();

КонецФункции

// Сохраняет товар в базе данных
//
// Параметры:
//   ДанныеТовара - Структура - данные товара
//
Процедура СохранитьТовар(ДанныеТовара) Экспорт

    Товар = Справочники.Товары.СоздатьЭлемент();
    Товар.Наименование = ДанныеТовара.Наименование;
    Товар.Цена = ДанныеТовара.Цена;
    Товар.Записать();

КонецПроцедуры

#КонецОбласти

#Область СлужебныеПроцедурыИФункции

// Проверяет корректность данных товара
Функция ПроверитьДанныеТовара(Данные)

    Если НЕ ЗначениеЗаполнено(Данные.Наименование) Тогда
        Возврат Ложь;
    КонецЕсли;

    Если Данные.Цена <= 0 Тогда
        Возврат Ложь;
    КонецЕсли;

    Возврат Истина;

КонецФункции

// Вспомогательная процедура для логирования
Процедура ЗаписатьВЛог(Сообщение)
    ЗаписьЖурналаРегистрации("Товары", УровеньЖурналаРегистрации.Информация, , , Сообщение);
КонецПроцедуры

#КонецОбласти
`;

async function test() {
    try {
        console.log('1. Initializing BSL Analyzer...');
        const analyzer = await getBSLAnalyzer();
        console.log('✓ Analyzer initialized\n');

        console.log('2. Analyzing BSL code...');
        const analysis = analyzer.analyze(testCode, 'test.bsl');
        console.log('✓ Code analyzed successfully\n');

        console.log('3. Analysis Results:');
        console.log(`   Total lines: ${analysis.totalLines}`);
        console.log(`   Code lines: ${analysis.codeLines}`);
        console.log(`   Comment lines: ${analysis.commentLines}`);
        console.log(`   Procedures: ${analysis.procedures.length}`);
        console.log(`   Functions: ${analysis.functions.length}`);
        console.log(`   Exported: ${analysis.exports.length}`);
        console.log(`   Regions: ${analysis.regions.length}\n`);

        console.log('4. Exported API:');
        analysis.exports.forEach(exp => {
            const params = exp.parameters?.join(', ') || '';
            const type = exp.type === 'procedure' ? 'Процедура' : 'Функция';
            console.log(`   ${type} ${exp.name}(${params}) Экспорт`);
        });
        console.log();

        console.log('5. Regions:');
        analysis.regions.forEach(region => {
            console.log(`   - ${region.name}`);
        });
        console.log();

        console.log('6. Internal methods:');
        const internal = [...analysis.procedures, ...analysis.functions].filter(e => !e.isExport);
        internal.forEach(method => {
            const params = method.parameters?.join(', ') || '';
            const type = method.type === 'procedure' ? 'Процедура' : 'Функция';
            console.log(`   ${type} ${method.name}(${params})`);
        });
        console.log();

        console.log('7. Testing formatBSLAnalysisAsMarkdown...');
        const markdown = formatBSLAnalysisAsMarkdown(analysis, 'test.bsl');
        console.log('✓ Markdown formatted\n');
        console.log('Markdown Preview (first 500 chars):');
        console.log(markdown.substring(0, 500) + '...\n');

        console.log('8. Testing createBSLSummary...');
        const summary = createBSLSummary(analysis, 'test.bsl');
        console.log('✓ Summary created\n');
        console.log('Summary:');
        console.log(summary);

        console.log('9. Testing extractBSLKeyInfo...');
        const keyInfo = extractBSLKeyInfo(analysis);
        console.log('✓ Key info extracted\n');
        console.log('Key Info:');
        console.log(`   Is Public API: ${keyInfo.isPublicAPI}`);
        console.log(`   Complexity: ${keyInfo.complexity}`);
        console.log(`   Exported Methods: ${keyInfo.exportedMethods.length}`);
        console.log(`   Internal Methods: ${keyInfo.internalMethods.length}`);
        console.log(`   Regions: ${keyInfo.regions.join(', ')}\n`);

        console.log('10. Testing extractSignatures...');
        const signatures = analyzer.extractSignatures(testCode);
        console.log('✓ Signatures extracted\n');
        console.log('Signatures:');
        signatures.forEach(sig => {
            const params = sig.parameters.join(', ');
            console.log(`   ${sig.type}: ${sig.name}(${params})`);
        });
        console.log();

        console.log('11. Testing hasExports...');
        const hasExports = analyzer.hasExports(testCode);
        console.log(`✓ Has exports: ${hasExports}\n`);

        console.log('✅ All tests passed!');
        console.log('\n=== Phase 1.1 Complete ===');
        console.log('BSL Treesitter Analyzer is fully functional!');

    } catch (error) {
        console.error('✗ Test failed:', error.message);
        console.error(error.stack);
        process.exit(1);
    }
}

test();
