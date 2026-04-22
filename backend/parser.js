/**
 * Advanced Rule-Based Command Parser.
 * Uses Regex, Intent Matching, and Text Normalization to map English to Python.
 */

// Helper: Converts spoken English math/logic into Python operators BEFORE parsing
function normalizeText(text) {
    return text.replace(/ plus /g, " + ")
               .replace(/ minus /g, " - ")
               .replace(/ times /g, " * ")
               .replace(/ divided by /g, " / ")
               .replace(/ is greater than /g, " > ")
               .replace(/ is less than /g, " < ")
               // "is equal to" in a condition should be ==, but in assignment it's =.
               // We will handle assignment strictly via Regex later, so default to == for safety in logic.
               .replace(/ is equal to /g, " == "); 
}

function parseCommand(command, state) {
    // 1. Sanitize and Normalize Input
    let rawText = command.toLowerCase().trim();
    let text = normalizeText(rawText);
    
    // Create a fresh copy of the state
    let newState = { 
        currentIndent: state.currentIndent, 
        codeLines: [...state.codeLines] 
    };
    let message = "Command processed successfully";

    // 2. Utility Functions for the AST (Abstract Syntax Tree) Builder
    const getIndent = () => "    ".repeat(newState.currentIndent);
    
    const appendLine = (line) => {
        newState.codeLines.push(`${getIndent()}${line}`);
    };
    
    // Automatically removes the placeholder 'pass' if we are adding real code inside a block
    const removeLastPass = () => {
        if (newState.codeLines[newState.codeLines.length - 1]?.trim() === "pass") {
            newState.codeLines.pop();
        }
    };

    // 3. Regex Pattern Matching Engine
    try {
        // --- FUNCTION CREATION ---
        // Ex: "create function calculate total" -> "def calculate_total():"
        let funcMatch = text.match(/^create function (.+)/);
        if (funcMatch) {
            let funcName = funcMatch[1].replace(/ /g, "_");
            appendLine(`def ${funcName}():`);
            newState.currentIndent += 1;
            appendLine("pass");
            return { newState, message: `Created function ${funcName}` };
        }

        // --- PARAMETERS ---
        // Ex: "take inputs a and b" -> updates last def to (a, b)
        let paramMatch = text.match(/(?:take|add) (?:parameters|inputs) (.+)/);
        if (paramMatch) {
            let params = paramMatch[1].replace(/ and /g, ", ");
            for (let i = newState.codeLines.length - 1; i >= 0; i--) {
                if (newState.codeLines[i].includes("def ")) {
                    newState.codeLines[i] = newState.codeLines[i].replace("():", `(${params}):`);
                    return { newState, message: `Added parameters: ${params}` };
                }
            }
        }

        // --- IF CONDITION ---
        // Ex: "if x > 5" (remember, text was normalized)
        let ifMatch = text.match(/^if (.+)/);
        if (ifMatch) {
            removeLastPass();
            let condition = ifMatch[1];
            appendLine(`if ${condition}:`);
            newState.currentIndent += 1;
            appendLine("pass");
            return { newState, message: "Added if condition" };
        }

        // --- ELSE CONDITION ---
        if (text === "else" || text === "add else" || text === "otherwise") {
            // Need to un-indent to match the if, then re-indent
            if (newState.currentIndent > 0) newState.currentIndent -= 1;
            removeLastPass();
            appendLine("else:");
            newState.currentIndent += 1;
            appendLine("pass");
            return { newState, message: "Added else condition" };
        }

        // --- WHILE LOOP ---
        let whileMatch = text.match(/^while (.+)/);
        if (whileMatch) {
            removeLastPass();
            appendLine(`while ${whileMatch[1]}:`);
            newState.currentIndent += 1;
            appendLine("pass");
            return { newState, message: "Added while loop" };
        }

        // --- FOR LOOP ---
        let forMatch = text.match(/for loop from (\d+) to (\d+)/);
        if (forMatch) {
            removeLastPass();
            appendLine(`for i in range(${forMatch[1]}, ${forMatch[2]}):`);
            newState.currentIndent += 1;
            appendLine("pass");
            return { newState, message: "Added for loop" };
        }

        // --- PRINT STATEMENT ---
        let printMatch = text.match(/^print (.+)/);
        if (printMatch) {
            removeLastPass();
            let printVal = printMatch[1];
            // If it has spaces, assume string. Else assume variable.
            if (printVal.includes(" ")) {
                appendLine(`print("${printVal}")`);
            } else {
                appendLine(`print(${printVal})`);
            }
            return { newState, message: "Added print statement" };
        }

        // --- RETURN STATEMENT ---
        let returnMatch = text.match(/^return (.+)/);
        if (returnMatch) {
            removeLastPass();
            appendLine(`return ${returnMatch[1]}`);
            return { newState, message: "Added return statement" };
        }

        // --- VARIABLE ASSIGNMENT ---
        // Ex: "create variable x equals 10", "x equals 10", "x = 10" (normalized)
        let varMatch = rawText.match(/(?:create variable )?([a-z0-9_]+)\s*(?:equals|is equal to)\s*(.+)/);
        if (varMatch) {
            removeLastPass();
            let varName = varMatch[1].trim();
            // We run the value side through the normalizer again in case of math (e.g. "a equals 5 plus 2")
            let varValue = normalizeText(varMatch[2].trim()); 
            
            // Basic string wrapping if the value is text, not numbers/math
            if (isNaN(varValue) && !varValue.match(/[+\-*/>==]/) && !varValue.includes(" ")) {
                 // Might be a string or a variable. We'll leave it raw for Python. 
                 // If you specifically want strings, you can say "create string x equals hello" 
            }
            
            appendLine(`${varName} = ${varValue}`);
            return { newState, message: `Assigned variable ${varName}` };
        }

        // --- END BLOCK (Exiting Indentation) ---
        if (text.includes("end function") || text.includes("end loop") || text.includes("end if") || text.includes("end block")) {
            if (newState.currentIndent > 0) {
                newState.currentIndent -= 1;
                return { newState, message: "Exited code block (indent reduced)" };
            } else {
                return { newState, message: "Already at base level indentation" };
            }
        }

        // --- FALLBACK ---
        // If no regex matched, it falls through here.
        appendLine(`# Unrecognized: ${command}`);
        message = "Command not recognized.";

    } catch (error) {
        console.error("Parser Error:", error);
        appendLine(`# Error parsing: ${command}`);
        message = "Error during parsing.";
    }

    return { newState, message };
}

module.exports = { parseCommand };