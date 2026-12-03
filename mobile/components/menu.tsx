import { useDrawContext } from "@/contexts/drawContext";
import type { Tool } from "@/contexts/drawContext";
import { StyleSheet, View } from "react-native";
import { IconButton } from "react-native-paper";

interface MenuProps {
  onSave: () => void;
  onDelete: () => void;
  onToolChange: (tool: Tool) => void;
}

export function Menu({ onSave, onDelete, onToolChange }: MenuProps) {
  const { tool } = useDrawContext();

  return (
    <View style={styles.container}>
      <MenuItem
        icon="eye"
        onPress={() => {
          onToolChange('view');
        }}
        selected={tool === 'view'}
      />
      <MenuItem
        icon="draw"
        onPress={() => {
          onToolChange('draw');
        }}
        selected={tool === 'draw'}
      />
      <MenuItem
        icon="shape-polygon-plus"
        onPress={() => {
          onToolChange('createPolygon');
        }}
        selected={tool === 'createPolygon'}
      />
      <MenuItem
        icon="delete"
        onPress={() => {
          onDelete();
          onToolChange('delete');
        }}
        selected={tool === 'delete'}
      />
      <MenuItem
        icon="content-save"
        onPress={() => {
          onSave();
          onToolChange('view');
        }}
      /> 
    </View>
  )
}

interface MenuItemProps {
    icon: string;
    onPress: () => void;
    selected?: boolean;
}
export function MenuItem({ icon, onPress, selected }: MenuItemProps) {
  return (
    <IconButton
      icon={icon}
      onPress={onPress}
      style={[styles.MenuItem, selected && { backgroundColor: '#c5c5c5' }]}
      iconColor={'#000'}
    />
  );
}


const styles = StyleSheet.create({
    container: {
        flexDirection: 'row',
        padding: 16,
        gap: 16,
    },
    MenuItem: {
        borderRadius: 8,
        width: 48,
        height: 48,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#efefef',
    }
})