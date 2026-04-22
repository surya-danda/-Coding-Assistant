import React, { useState, useEffect, useRef } from 'react';

function App() {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [code, setCode] = useState('');
  const [statusMsg, setStatusMsg] = useState('Idle');
  const [output, setOutput] = useState('Terminal output will appear here...');
  const [isRunning, setIsRunning] = useState(false);
  
  // NEW: State to track which mode is active
  const [isAIMode, setIsAIMode] = useState(false); 
  
  const recognitionRef = useRef(null);

  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.continuous = false; 
      recognitionRef.current.interimResults = true; 
      recognitionRef.current.lang = 'en-US';

      recognitionRef.current.onresult = (event) => {
        let finalTranscript = '';
        let interimTranscript = '';
        for (let i = event.resultIndex; i < event.results.length; ++i) {
          if (event.results[i].isFinal) {
            finalTranscript += event.results[i][0].transcript;
          } else {
            interimTranscript += event.results[i][0].transcript;
          }
        }
        setTranscript(finalTranscript || interimTranscript);
        if (finalTranscript) {
          processCommand(finalTranscript);
        }
      };

      recognitionRef.current.onerror = (event) => {
        setStatusMsg(`Error: ${event.error}`);
        setIsListening(false);
      };

      recognitionRef.current.onend = () => {
        setIsListening(false);
        setStatusMsg('Stopped listening');
      };
    } else {
      setStatusMsg('Speech Recognition not supported.');
    }
  }, [code, isAIMode]); // added dependencies so it has latest state

  const toggleListen = () => {
    if (isListening) {
      recognitionRef.current.stop();
    } else {
      setTranscript('');
      recognitionRef.current.start();
      setIsListening(true);
      setStatusMsg('Listening...');
    }
  };

  const processCommand = async (commandText) => {
    if (!commandText.trim()) return;
    
    setStatusMsg(isAIMode ? 'Gemini is thinking... ✨' : 'Processing fast command...');
    
    // Choose endpoint and payload based on mode
    const endpoint = isAIMode ? 'http://localhost:5000/api/gemini-parse' : 'http://localhost:5000/api/parse';
    const payload = isAIMode ? { command: commandText, currentCode: code } : { command: commandText };

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      
      const data = await response.json();
      if(data.error) {
          setStatusMsg(data.error);
          return;
      }
      setCode(data.code);
      setStatusMsg(data.message);
    } catch (err) {
      setStatusMsg('Backend error. Is the server running?');
    }
  };

  const handleManualSubmit = () => {
    processCommand(transcript);
  };

  const executeCode = async () => {
    setIsRunning(true);
    setOutput('Running...');
    try {
      const response = await fetch('http://localhost:5000/api/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: code }) 
      });
      const data = await response.json();
      setOutput(data.output);
    } catch (err) {
      setOutput('Failed to connect to the server.');
    } finally {
      setIsRunning(false);
    }
  };

  const clearCode = () => {
      setCode('');
      setOutput('Terminal output will appear here...');
      setTranscript('');
      if(!isAIMode) processCommand("clear code");
  };

  return (
    <div className="min-h-screen bg-gray-900 text-gray-100 p-8 font-sans flex flex-col">
      <header className="mb-8 flex justify-between items-center">
        <div>
            <h1 className="text-3xl font-bold text-blue-400">Voice-to-Python Coding Assistant</h1>
            <p className="text-gray-400 mt-2">Speak natural English. Generate & Run Python code.</p>
        </div>
        
        {/* NEW: AI Mode Toggle Switch */}
        <div className="flex items-center gap-3 bg-gray-800 p-2 rounded-lg border border-gray-700">
            <span className={`text-sm font-semibold ${!isAIMode ? 'text-blue-400' : 'text-gray-500'}`}>Fast Rules</span>
            <button 
                onClick={() => setIsAIMode(!isAIMode)}
                className={`w-14 h-7 flex items-center rounded-full p-1 cursor-pointer transition-colors ${isAIMode ? 'bg-purple-600' : 'bg-blue-600'}`}
            >
                <div className={`bg-white w-5 h-5 rounded-full shadow-md transform transition-transform ${isAIMode ? 'translate-x-7' : 'translate-x-0'}`}></div>
            </button>
            <span className={`text-sm font-semibold ${isAIMode ? 'text-purple-400' : 'text-gray-500'}`}>Gemini AI ✨</span>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 flex-grow">
        
        {/* Left Column */}
        <div className="col-span-1 flex flex-col gap-6">
          <div className="bg-gray-800 p-6 rounded-lg shadow-lg border border-gray-700">
            <h2 className="text-xl font-semibold mb-4 text-white">Microphone Controls</h2>
            <button 
              onClick={toggleListen}
              className={`w-full py-3 rounded-md font-bold text-white transition-all ${
                isListening ? 'bg-red-500 hover:bg-red-600 shadow-[0_0_15px_rgba(239,68,68,0.5)]' : 
                (isAIMode ? 'bg-purple-600 hover:bg-purple-700' : 'bg-blue-600 hover:bg-blue-700')
              }`}
            >
              {isListening ? 'Stop Recording' : 'Start Recording'}
            </button>
            <p className="mt-4 text-sm text-gray-400">Status: <span className={isAIMode ? "text-purple-300" : "text-white"}>{statusMsg}</span></p>
          </div>

          <div className="bg-gray-800 p-6 rounded-lg shadow-lg border border-gray-700 flex-grow flex flex-col">
            <h2 className="text-xl font-semibold mb-4 text-white">Live Transcript / Edit</h2>
            <textarea 
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleManualSubmit();
                }
              }}
              placeholder="Waiting for voice..."
              className="w-full flex-grow p-4 bg-gray-900 rounded-md text-gray-300 border border-gray-700 focus:border-indigo-500 outline-none resize-none"
            />
            <button 
              onClick={handleManualSubmit}
              className="mt-4 w-full py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded font-semibold transition-colors"
            >
              Process Text Command (Enter)
            </button>
          </div>
        </div>

        {/* Right Column */}
        <div className="col-span-1 lg:col-span-2 flex flex-col gap-6">
          <div className="bg-gray-800 p-6 rounded-lg shadow-lg border border-gray-700 flex flex-col h-2/3">
            <div className="flex justify-between items-center mb-4">
              <h2 className={`text-xl font-semibold ${isAIMode ? 'text-purple-400' : 'text-green-400'}`}>Generated Python Code</h2>
              <div className="flex gap-2">
                <button 
                  onClick={executeCode}
                  disabled={isRunning}
                  className="text-sm bg-green-600 hover:bg-green-500 text-white px-4 py-2 rounded font-bold transition-colors disabled:opacity-50"
                >
                  {isRunning ? 'Executing...' : '▶ Run Code'}
                </button>
                <button 
                  onClick={clearCode}
                  className="text-sm bg-gray-700 hover:bg-gray-600 px-4 py-2 rounded text-white transition-colors"
                >
                  Clear
                </button>
              </div>
            </div>
            <textarea 
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className="w-full flex-grow bg-[#1e1e1e] text-[#d4d4d4] font-mono p-4 rounded-md outline-none resize-none border border-gray-700 focus:border-blue-500 transition-colors"
              spellCheck="false"
            />
          </div>

          <div className="bg-gray-800 p-6 rounded-lg shadow-lg border border-gray-700 flex flex-col h-1/3">
             <h2 className="text-md font-semibold text-gray-400 mb-2 uppercase tracking-wider">Output Terminal</h2>
             <div className="w-full flex-grow bg-black text-green-400 font-mono p-4 rounded-md overflow-y-auto border border-gray-700 whitespace-pre-wrap">
                {output}
             </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default App;