import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Clipboard,
} from 'react-native';

const CodeBlock = ({ code, language, showLineNumbers = true, maxHeight = 300 }) => {
  const [isCopied, setIsCopied] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [hasScroll, setHasScroll] = useState(false);
  const scrollViewRef = useRef(null);

  useEffect(() => {
    // Check if content needs scrolling
    if (scrollViewRef.current) {
      scrollViewRef.current.measure((fx, fy, width, height, px, py) => {
        const contentHeight = height;
        setHasScroll(contentHeight > maxHeight);
      });
    }
  }, [code, maxHeight]);

  const handleCopy = () => {
    Clipboard.setString(code);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  const toggleExpand = () => {
    setIsExpanded(!isExpanded);
  };

  const getLanguageName = () => {
    const languageMap = {
      cpp: "C++",
      "c++": "C++",
      c: "C",
      cs: "C#",
      java: "Java",
      py: "Python",
      python: "Python",
      js: "JavaScript",
      javascript: "JavaScript",
      sql: "SQL",
      bash: "Bash",
      sh: "Shell",
      json: "JSON",
    };
    return languageMap[language?.toLowerCase()] || "Text";
  };

  const lines = code.split('\n');

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerInfo}>
          <Text style={styles.languageText}>{getLanguageName()}</Text>
          <Text style={styles.linesText}>
            {lines.length} {lines.length === 1 ? 'line' : 'lines'}
          </Text>
        </View>
        <View style={styles.headerActions}>
          {hasScroll && (
            <TouchableOpacity onPress={toggleExpand} style={styles.actionButton}>
              <Text style={styles.actionText}>
                {isExpanded ? 'Collapse' : 'Expand'}
              </Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity onPress={handleCopy} style={styles.actionButton}>
            <Text style={styles.actionText}>
              {isCopied ? 'Copied!' : 'Copy'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Code Content */}
      <ScrollView
        ref={scrollViewRef}
        horizontal
        style={[
          styles.codeScrollView,
          { maxHeight: isExpanded ? undefined : maxHeight }
        ]}
      >
        <View style={styles.codeContent}>
          {/* Line Numbers */}
          {showLineNumbers && (
            <View style={styles.lineNumbers}>
              {lines.map((_, index) => (
                <Text key={`line-${index}`} style={styles.lineNumber}>
                  {index + 1}
                </Text>
              ))}
            </View>
          )}
          
          {/* Code Text */}
          <View style={styles.codeTextContainer}>
            <Text style={styles.codeText}>
              {code}
            </Text>
          </View>
        </View>
      </ScrollView>

      {/* Fade Overlay */}
      {!isExpanded && hasScroll && (
        <View style={styles.fadeOverlay} />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginVertical: 10,
    borderRadius: 8,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#333',
    backgroundColor: '#1e1e1e',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#2d2d2d',
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  headerInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  languageText: {
    color: '#e0e0e0',
    fontSize: 12,
    fontWeight: 'bold',
    marginRight: 8,
  },
  linesText: {
    color: '#888',
    fontSize: 10,
  },
  headerActions: {
    flexDirection: 'row',
  },
  actionButton: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    marginLeft: 8,
  },
  actionText: {
    color: '#999',
    fontSize: 12,
  },
  codeScrollView: {
    backgroundColor: '#1e1e1e',
  },
  codeContent: {
    flexDirection: 'row',
    padding: 12,
  },
  lineNumbers: {
    marginRight: 12,
    paddingRight: 12,
    borderRightWidth: 1,
    borderRightColor: '#444',
  },
  lineNumber: {
    color: '#888',
    fontSize: 12,
    textAlign: 'right',
    paddingRight: 4,
    fontFamily: 'monospace',
  },
  codeTextContainer: {
    flex: 1,
  },
  codeText: {
    color: '#d4d4d4',
    fontSize: 12,
    fontFamily: 'monospace',
  },
  fadeOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 40,
    backgroundColor: 'rgba(30, 30, 30, 0.8)',
    opacity: 0.8,
  },
});

export default CodeBlock;