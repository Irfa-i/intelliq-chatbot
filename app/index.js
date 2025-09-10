import React, { useState, useEffect, useRef } from 'react';
import {
  SafeAreaView,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import Groq from 'groq-sdk';
import { formatText, renderFormattedText } from './formatText';


// Message component to display individual chat messages
const MessageBubble = ({ message, isUser }) => (
    <View style={[styles.messageBubble, isUser ? styles.userBubble : styles.aiBubble]}>
      {isUser ? (
        <Text style={[styles.messageText, styles.userText]}>
          {message.content}
        </Text>
      ) : (
        // For AI messages, use a container with proper constraints
        <View style={{ width: '100%' }}>
          {renderFormattedText(message.content.trim())}
        </View>
      )}
    </View>
  );
  
  

// Input component for user to type and send messages
const ChatInput = ({ onSend, onNewChat, disabled }) => {
  const [message, setMessage] = useState('');

  const handleSend = () => {
    if (message.trim()) {
      onSend(message);
      setMessage('');
    }
  };

  return (
    <View style={styles.inputContainer}>
      <View style={styles.buttonsContainer}>
        <TouchableOpacity 
          style={styles.newChatButton} 
          onPress={onNewChat}
        >
          <Text style={styles.newChatButtonText}>+ New Chat</Text>
        </TouchableOpacity>
      </View>
      <View style={styles.messageInputRow}>
        <TextInput
          style={styles.textInput}
          value={message}
          onChangeText={setMessage}
          placeholder="Type a message..."
          placeholderTextColor="#777"
          multiline
          disabled={disabled}
        />
        <TouchableOpacity 
          style={[styles.sendButton, disabled ? styles.disabledButton : null]} 
          onPress={handleSend}
          disabled={disabled}
        >
          <Text style={styles.sendButtonText}>Send</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

// Settings component to adjust model parameters
const SettingsPanel = ({ settings, onSettingsChange, visible }) => {
  if (!visible) return null;

  return (
    <View style={styles.settingsPanel}>
      <Text style={styles.settingsTitle}>Chat Settings</Text>
      
      <Text style={styles.settingLabel}>Model</Text>
      <TextInput
        style={styles.settingInput}
        value={settings.model}
        onChangeText={(text) => onSettingsChange('model', text)}
        placeholder="Enter model name"
      />
      
      <Text style={styles.settingLabel}>Temperature (0-1)</Text>
      <TextInput
        style={styles.settingInput}
        value={settings.temperature.toString()}
        onChangeText={(text) => onSettingsChange('temperature', parseFloat(text) || 0)}
        keyboardType="numeric"
        placeholder="0.6"
      />
      
      <Text style={styles.settingLabel}>Max Tokens</Text>
      <TextInput
        style={styles.settingInput}
        value={settings.max_completion_tokens.toString()}
        onChangeText={(text) => onSettingsChange('max_completion_tokens', parseInt(text) || 100)}
        keyboardType="numeric"
        placeholder="4096"
      />
      
      <Text style={styles.settingLabel}>Top P (0-1)</Text>
      <TextInput
        style={styles.settingInput}
        value={settings.top_p.toString()}
        onChangeText={(text) => onSettingsChange('top_p', parseFloat(text) || 0)}
        keyboardType="numeric"
        placeholder="0.95"
      />
    </View>
  );
};

// Main App component
const GroqChatApp = () => {
  const [messages, setMessages] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [apiKey, setApiKey] = useState('');
  const [showSettings, setShowSettings] = useState(false);
  const [settings, setSettings] = useState({
    model: 'deepseek-r1-distill-llama-70b',
    temperature: 0.6,
    max_completion_tokens: 4096,
    top_p: 0.95,
    stream: true,
  });
  const [isKeySet, setIsKeySet] = useState(false);
  
  const flatListRef = useRef(null);
  const [streamingMessage, setStreamingMessage] = useState('');

  const handleSettingsChange = (key, value) => {
    setSettings(prev => ({
      ...prev,
      [key]: value
    }));
  };

  const submitApiKey = () => {
    if (apiKey.trim()) {
      setIsKeySet(true);
    }
  };

  const startNewChat = () => {
    // Clear all messages
    setMessages([]);
    // Reset streaming message
    setStreamingMessage('');
  };

  const sendMessage = async (content) => {
    // Add user message to chat
    const userMessage = { role: 'user', content };
    setMessages(prevMessages => [...prevMessages, userMessage]);
    
    // Start loading indicator and reset streaming message
    setIsLoading(true);
    setStreamingMessage('');
    
    // Add a placeholder for the assistant's response
    setMessages(prevMessages => [
      ...prevMessages, 
      { role: 'assistant', content: '' }
    ]);
    
    try {
      // Prepare message history for API
      const messageHistory = [...messages.slice(0, -1), userMessage].map(msg => ({
        role: msg.role,
        content: msg.content,
      }));
      
      // Initialize Groq client
      const groq = new Groq({ apiKey });
      
      // Set a flag to switch to non-streaming if streaming fails
      let streamingFailed = false;
      
      // If streaming is enabled, try that first
      if (settings.stream) {
        try {
          const streamingCompletion = await groq.chat.completions.create({
            messages: messageHistory,
            model: settings.model,
            temperature: settings.temperature,
            max_completion_tokens: settings.max_completion_tokens,
            top_p: settings.top_p,
            stream: true,
            stop: null
          });
          
          let fullResponse = '';
          
          // Handle streaming response
          for await (const chunk of streamingCompletion) {
            const content = chunk.choices[0]?.delta?.content || '';
            fullResponse += content;
            
            // Clean the response by removing <think></think> tags
            const cleanedResponse = removeThinkTags(fullResponse);
            
            // Update the streaming message
            setStreamingMessage(cleanedResponse);
            
            // Update the last message in the messages array
            setMessages(prevMessages => {
              const updatedMessages = [...prevMessages];
              updatedMessages[updatedMessages.length - 1].content = cleanedResponse;
              return updatedMessages;
            });
          }
        } catch (streamError) {
          console.warn('Streaming failed, falling back to non-streaming mode:', streamError);
          streamingFailed = true;
        }
      }
      
      // If streaming is disabled or failed, use non-streaming mode
      if (!settings.stream || streamingFailed) {
        const nonStreamingCompletion = await groq.chat.completions.create({
          messages: messageHistory,
          model: settings.model,
          temperature: settings.temperature,
          max_completion_tokens: settings.max_completion_tokens,
          top_p: settings.top_p,
          stream: false,
          stop: null
        });
        
        const content = nonStreamingCompletion.choices[0]?.message?.content || '';
        
        // Clean the response by removing <think></think> tags
        const cleanedResponse = removeThinkTags(content);
        
        // Update the assistant message with the full response
        setMessages(prevMessages => {
          const updatedMessages = [...prevMessages];
          updatedMessages[updatedMessages.length - 1].content = cleanedResponse;
          return updatedMessages;
        });
      }
    } catch (error) {
      console.error('Error calling Groq API:', error);
      
      // Update the placeholder message with the error
      setMessages(prevMessages => {
        const updatedMessages = [...prevMessages];
        updatedMessages[updatedMessages.length - 1].content = 
          `Error: ${error.message || 'Failed to connect to Groq API. Please check your API key, model name, and network connection.'}`;
        return updatedMessages;
      });
    } finally {
      setIsLoading(false);
    }
  };
  
  // Helper function to remove <think></think> tags
  const removeThinkTags = (text) => {
    // Remove <think> tags and their content
    return text.replace(/<think>[\s\S]*?<\/think>/g, '');
  };

  // Scroll to bottom when messages change
  useEffect(() => {
    if (flatListRef.current && messages.length > 0) {
      flatListRef.current.scrollToEnd({ animated: true });
    }
  }, [messages]);

  // API Key input screen
  if (!isKeySet) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.apiKeyContainer}>
          <Text style={styles.appTitle}>Groq Chat</Text>
          <Text style={styles.apiKeyLabel}>Enter your Groq API Key to continue</Text>
          <TextInput
            style={styles.apiKeyInput}
            value={apiKey}
            onChangeText={setApiKey}
            placeholder="Enter your Groq API Key"
            placeholderTextColor="#777"
            secureTextEntry
          />
          <TouchableOpacity style={styles.apiKeyButton} onPress={submitApiKey}>
            <Text style={styles.apiKeyButtonText}>Connect to Groq</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Groq Chat</Text>
        <TouchableOpacity onPress={() => setShowSettings(!showSettings)}>
          <Text style={styles.settingsButton}>{showSettings ? "Hide Settings" : "Settings"}</Text>
        </TouchableOpacity>
      </View>
      
      <SettingsPanel 
        settings={settings} 
        onSettingsChange={handleSettingsChange} 
        visible={showSettings} 
      />
      
      <KeyboardAvoidingView 
        style={styles.chatContainer}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
      >
        {messages.length === 0 ? (
          <View style={styles.welcomeContainer}>
            <Text style={styles.welcomeText}>
              Welcome to Groq Chat! Send a message to start a conversation.
            </Text>
          </View>
        ) : (
            <FlatList
            ref={flatListRef}
            data={messages}
            extraData={messages.length} // Add this line to ensure re-render on new messages
            renderItem={({ item, index }) => (
              <MessageBubble 
                message={item} 
                isUser={item.role === 'user'} 
              />
            )}
            keyExtractor={(_, index) => index.toString()}
            contentContainerStyle={styles.messagesContainer}
          />
        )}
        
        {isLoading && (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="small" color="#4a90e2" />
            <Text style={styles.loadingText}>Groq is thinking...</Text>
          </View>
        )}
        
        <ChatInput 
          onSend={sendMessage} 
          onNewChat={startNewChat}
          disabled={isLoading} 
        />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 15,
    backgroundColor: '#4a90e2',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#fff',
  },
  settingsButton: {
    color: '#fff',
    fontSize: 14,
  },
  chatContainer: {
    flex: 1,
  },
  welcomeContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  welcomeText: {
    textAlign: 'center',
    color: '#777',
    fontSize: 16,
  },
  messagesContainer: {
    padding: 10,
  },
  messageBubble: {
    maxWidth: '80%',
    padding: 12,
    borderRadius: 18,
    marginVertical: 5,
  },
  userBubble: {
    backgroundColor: '#4a90e2',
    alignSelf: 'flex-end',
    marginLeft: '20%',
    borderBottomRightRadius: 5,
  },
  aiBubble: {
    backgroundColor: '#e5e5ea',
    alignSelf: 'flex-start',
    marginRight: '20%',
    borderBottomLeftRadius: 5,
  },
  messageText: {
    fontSize: 16,
  },
  userText: {
    color: '#fff',
  },
  aiText: {
    color: '#000',
    marginTop: 0, // Ensure no top margin
    paddingTop: 0, // Ensure no top padding
  },
  inputContainer: {
    padding: 10,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#e5e5e5',
  },
  buttonsContainer: {
    marginBottom: 8,
  },
  messageInputRow: {
    flexDirection: 'row',
  },
  newChatButton: {
    backgroundColor: '#e5e5ea',
    borderRadius: 20,
    paddingVertical: 8,
    paddingHorizontal: 15,
    alignSelf: 'flex-start',
  },
  newChatButtonText: {
    color: '#555',
    fontWeight: '600',
  },
  textInput: {
    flex: 1,
    backgroundColor: '#f0f0f0',
    borderRadius: 20,
    paddingHorizontal: 15,
    paddingVertical: 10,
    marginRight: 10,
    fontSize: 16,
  },
  sendButton: {
    backgroundColor: '#4a90e2',
    borderRadius: 20,
    paddingHorizontal: 15,
    justifyContent: 'center',
  },
  disabledButton: {
    backgroundColor: '#b3d0f7',
  },
  sendButtonText: {
    color: '#fff',
    fontWeight: 'bold',
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 10,
  },
  loadingText: {
    marginLeft: 10,
    color: '#777',
    fontSize: 14,
  },
  settingsPanel: {
    backgroundColor: '#fff',
    padding: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e5e5',
  },
  settingsTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 10,
  },
  settingLabel: {
    fontSize: 14,
    color: '#555',
    marginTop: 10,
    marginBottom: 5,
  },
  settingInput: {
    backgroundColor: '#f0f0f0',
    padding: 10,
    borderRadius: 5,
    fontSize: 14,
  },
  apiKeyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  appTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 30,
    color: '#4a90e2',
  },
  apiKeyLabel: {
    fontSize: 16,
    marginBottom: 20,
    textAlign: 'center',
    color: '#555',
  },
  apiKeyInput: {
    width: '100%',
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 15,
    fontSize: 16,
    marginBottom: 20,
  },
  apiKeyButton: {
    backgroundColor: '#4a90e2',
    paddingVertical: 12,
    paddingHorizontal: 30,
    borderRadius: 8,
  },
  apiKeyButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
});

export default GroqChatApp;