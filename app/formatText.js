import React from 'react';
import { Text, View, ScrollView } from 'react-native';

// Helper function to process inline formatting within text
const formatInlineText = (text) => {
  if (!text) return null;
  
  // Split by formatting markers
  const segments = [];
  let currentText = '';
  let inBold = false;
  let inItalic = false;
  let inCode = false;
  
  for (let i = 0; i < text.length; i++) {
    // Handle bold (**text**)
    if (i < text.length - 1 && text[i] === '*' && text[i + 1] === '*') {
      // Push current text with current formatting
      if (currentText) {
        segments.push({
          text: currentText,
          bold: inBold,
          italic: inItalic,
          code: inCode
        });
        currentText = '';
      }
      
      // Toggle bold state
      inBold = !inBold;
      i++; // Skip the second *
      continue;
    }
    
    // Handle italic (*text*)
    if (text[i] === '*' && (i === 0 || text[i - 1] !== '*') && (i === text.length - 1 || text[i + 1] !== '*')) {
      // Push current text with current formatting
      if (currentText) {
        segments.push({
          text: currentText,
          bold: inBold,
          italic: inItalic,
          code: inCode
        });
        currentText = '';
      }
      
      // Toggle italic state
      inItalic = !inItalic;
      continue;
    }
    
    // Handle inline code (`text`)
    if (text[i] === '`') {
      // Push current text with current formatting
      if (currentText) {
        segments.push({
          text: currentText,
          bold: inBold,
          italic: inItalic,
          code: inCode
        });
        currentText = '';
      }
      
      // Toggle code state
      inCode = !inCode;
      continue;
    }
    
    // Add character to current segment
    currentText += text[i];
  }
  
  // Add any remaining text
  if (currentText) {
    segments.push({
      text: currentText,
      bold: inBold,
      italic: inItalic,
      code: inCode
    });
  }
  
  // Convert segments to Text components
  return segments.map((segment, index) => (
    <Text 
      key={index} 
      style={[
        segment.bold && { fontWeight: 'bold' },
        segment.italic && { fontStyle: 'italic' },
        segment.code && { fontFamily: 'monospace', backgroundColor: '#f0f0f0', paddingHorizontal: 2 }
      ]}
    >
      {segment.text}
    </Text>
  ));
};

// Function to handle table cell content with inline formatting
const TableCell = ({ content, isHeader }) => {
  return (
    <Text style={isHeader ? { fontWeight: 'bold' } : {}}>
      {formatInlineText(content)}
    </Text>
  );
};

// Process markdown tables
const renderTable = (tableLines) => {
  if (tableLines.length < 3) return null; // Need at least header, separator, and one data row
  
  // Parse header
  const headerRow = tableLines[0];
  const headerCells = headerRow
    .split('|')
    .filter(cell => cell.trim() !== '')
    .map(cell => cell.trim());
  
  // Parse separator to determine column alignment
  const separatorRow = tableLines[1];
  const alignments = separatorRow
    .split('|')
    .filter(cell => cell.trim() !== '')
    .map(cell => {
      cell = cell.trim();
      if (cell.startsWith(':') && cell.endsWith(':')) return 'center';
      if (cell.endsWith(':')) return 'right';
      return 'left';
    });
  
  // Parse data rows
  const dataRows = tableLines.slice(2).map(row => 
    row
      .split('|')
      .filter(cell => cell.trim() !== '')
      .map(cell => cell.trim())
  );
  
  // Calculate column widths (use max width of each column)
  let columnWidths = new Array(headerCells.length).fill(0);
  
  // Check header cells
  headerCells.forEach((cell, index) => {
    // Remove formatting markers when calculating width
    const plainText = cell
      .replace(/\*\*(.*?)\*\*/g, '$1')
      .replace(/\*(.*?)\*/g, '$1')
      .replace(/`(.*?)`/g, '$1');
    columnWidths[index] = Math.max(columnWidths[index], plainText.length);
  });
  
  // Check data cells
  dataRows.forEach(row => {
    row.forEach((cell, index) => {
      if (index < columnWidths.length) {
        // Remove formatting markers when calculating width
        const plainText = cell
          .replace(/\*\*(.*?)\*\*/g, '$1')
          .replace(/\*(.*?)\*/g, '$1')
          .replace(/`(.*?)`/g, '$1');
        columnWidths[index] = Math.max(columnWidths[index], plainText.length);
      }
    });
  });
  
  // Apply minimum width
  columnWidths = columnWidths.map(width => Math.max(width * 8, 80));  // Approximate character width
  
  return (
    <ScrollView horizontal={true} style={{ marginVertical: 8, maxWidth: '100%' }}>
    <View style={{ 
      borderWidth: 1, 
      borderColor: '#ccc', 
      borderRadius: 5, 
      overflow: 'hidden',
      maxWidth: '100%' // Add max width constraint
    }}>
        {/* Header row */}
        <View style={{ flexDirection: 'row', backgroundColor: '#f0f0f0' }}>
          {headerCells.map((cell, index) => (
            <View 
              key={`header-${index}`} 
              style={{ 
                width: columnWidths[index], 
                padding: 8, 
                borderRightWidth: index < headerCells.length - 1 ? 1 : 0, 
                borderRightColor: '#ccc',
                alignItems: alignments[index] === 'center' ? 'center' : 
                           alignments[index] === 'right' ? 'flex-end' : 'flex-start'
              }}
            >
              <TableCell content={cell} isHeader={true} />
            </View>
          ))}
        </View>
        
        {/* Data rows */}
        {dataRows.map((row, rowIndex) => (
          <View 
            key={`row-${rowIndex}`} 
            style={{ 
              flexDirection: 'row', 
              borderTopWidth: 1, 
              borderTopColor: '#ccc',
              backgroundColor: rowIndex % 2 === 0 ? '#fff' : '#f8f8f8'
            }}
          >
            {row.map((cell, cellIndex) => (
              cellIndex < headerCells.length && (
                <View 
                  key={`cell-${rowIndex}-${cellIndex}`} 
                  style={{ 
                    width: columnWidths[cellIndex],
                    padding: 8, 
                    borderRightWidth: cellIndex < row.length - 1 ? 1 : 0, 
                    borderRightColor: '#ccc',
                    alignItems: alignments[cellIndex] === 'center' ? 'center' : 
                               alignments[cellIndex] === 'right' ? 'flex-end' : 'flex-start'
                  }}
                >
                  <TableCell content={cell} isHeader={false} />
                </View>
              )
            ))}
          </View>
        ))}
      </View>
    </ScrollView>
  );
};

// Main function to convert markdown to React Native components
export const formatText = (text) => {
  if (!text) return null;
  
  // First, remove any <think></think> tags
  let cleanedText = text.replace(/<think>[\s\S]*?<\/think>/g, '');
  
  // Split the text by lines to process block elements
  const lines = cleanedText.split('\n');
  
  // Array to store the resulting components
  const components = [];
  
  // Track if we're in a table
  let tableLines = [];
  let inTable = false;
  
  // Process each line
  for (let i = 0; i < lines.length; i++) {
    let line = lines[i];
    
    // Check if this is a table line
    const isTableLine = line.trim().startsWith('|') && line.trim().endsWith('|');
    
    // Handle table start
    if (!inTable && isTableLine && i + 1 < lines.length && 
        lines[i + 1].includes('|') && lines[i + 1].includes('-')) {
      inTable = true;
      tableLines = [line];
      continue;
    }
    
    // Handle table continuation
    if (inTable) {
      if (isTableLine) {
        tableLines.push(line);
        continue;
      } else {
        // End of table
        components.push(
          <View key={`table-${i}`}>
            {renderTable(tableLines)}
          </View>
        );
        tableLines = [];
        inTable = false;
        // Process the current non-table line below
      }
    }
    
    // Handle headings
    if (line.match(/^# (.*)/)) {
      components.push(
        <Text key={`h1-${i}`} style={{ fontSize: 24, fontWeight: 'bold', marginVertical: 8 }}>
          {formatInlineText(line.replace(/^# (.*)/, '$1'))}
        </Text>
      );
      continue;
    }
    
    if (line.match(/^## (.*)/)) {
      components.push(
        <Text key={`h2-${i}`} style={{ fontSize: 20, fontWeight: 'bold', marginVertical: 6 }}>
          {formatInlineText(line.replace(/^## (.*)/, '$1'))}
        </Text>
      );
      continue;
    }
    
    if (line.match(/^### (.*)/)) {
      components.push(
        <Text key={`h3-${i}`} style={{ fontSize: 18, fontWeight: 'bold', marginVertical: 4 }}>
          {formatInlineText(line.replace(/^### (.*)/, '$1'))}
        </Text>
      );
      continue;
    }
    
    // Handle unordered lists
    if (line.match(/^- (.*)/)) {
      components.push(
        <View key={`list-item-${i}`} style={{ flexDirection: 'row', marginLeft: 10, marginVertical: 2 }}>
          <Text style={{ marginRight: 5 }}>•</Text>
          <Text>{formatInlineText(line.replace(/^- (.*)/, '$1'))}</Text>
        </View>
      );
      continue;
    }
    
    // Handle blockquotes
    if (line.match(/^> (.*)/)) {
      components.push(
        <View key={`quote-${i}`} style={{ borderLeftWidth: 2, borderLeftColor: '#ccc', paddingLeft: 10, marginVertical: 4 }}>
          <Text style={{ fontStyle: 'italic', color: '#666' }}>
            {formatInlineText(line.replace(/^> (.*)/, '$1'))}
          </Text>
        </View>
      );
      continue;
    }
    
    // Handle code blocks
    if (line.startsWith('```')) {
      let codeBlockContent = '';
      let j = i + 1;
      
      // Find the closing ```
      while (j < lines.length && !lines[j].startsWith('```')) {
        codeBlockContent += lines[j] + (j < lines.length - 1 && !lines[j + 1].startsWith('```') ? '\n' : '');
        j++;
      }
      
      if (j < lines.length) {
        components.push(
          <View key={`code-block-${i}`} style={{ backgroundColor: '#f0f0f0', padding: 10, borderRadius: 5, marginVertical: 4 }}>
            <Text style={{ fontFamily: 'monospace' }}>
              {codeBlockContent}
            </Text>
          </View>
        );
        
        i = j; // Skip the processed lines
        continue;
      }
    }
    
    // Process normal text with inline formatting
    if (line.trim()) {
      components.push(
        <Text key={`line-${i}`} style={{ marginVertical: 2 }}>
          {formatInlineText(line)}
        </Text>
      );
    } else {
      // Empty line
      components.push(
        <View key={`space-${i}`} style={{ height: 8 }} />
      );
    }
  }
  
  // Process any remaining table
  if (inTable && tableLines.length > 0) {
    components.push(
      <View key={`table-final`}>
        {renderTable(tableLines)}
      </View>
    );
  }
  
  return components;
};

// Function to render text with proper formatting (used by MessageBubble)
export const renderFormattedText = (text) => {
  if (!text) return null;
  return formatText(text);
};